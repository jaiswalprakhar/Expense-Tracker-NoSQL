const User = require('../models/user');
const Expense = require('../models/expense');
const ExpenseFile = require('../models/expenseFile');
const { generateAccessToken } = require('../util/jwtUtil');
const { generateHTML } = require('../util/expenseHTML');
const { generatePDF } = require('../util/generatePDF'); 
const mongoose = require('mongoose');
const S3Services = require('../services/s3Services');

exports.getExpenses = async (req, res, next) => {
    try {
        const totalItems = await Expense.countDocuments({ userId: req.user._id });

        if(totalItems > 0)  {
            let page = +req.query.page;
            const ITEMS_PER_PAGE = +req.query.range || 5;

            if((ITEMS_PER_PAGE * page) > totalItems) {
                page = Math.ceil(totalItems / ITEMS_PER_PAGE);
            }
    
            const offset = (page - 1) * ITEMS_PER_PAGE;
            const limit = ITEMS_PER_PAGE;            
            const userExpensePromise = Expense.find({ userId: req.user._id })
                                        .skip(offset)
                                        .limit(limit)
                                        .sort({ createdAt: -1 });
    
            const expenseFileDataPromise = ExpenseFile.find({ userId: req.user._id });
    
            const [userExpense, expenseFileData] = await Promise.all([
                userExpensePromise,
                expenseFileDataPromise
            ]);

            if(!userExpense || !expenseFileData) {
                throw new Error('Unable to fetch Expenses or Expense File Data');
            }

            const message = 'Expenses Fetched';

            return res.status(200).json({
                message: message,
                expenseFileData: expenseFileData,
                userExpenses: userExpense,
                currentPage: page,
                hasNextPage: ITEMS_PER_PAGE * page < totalItems,
                nextPage: page + 1,
                hasPreviousPage: page > 1,
                previousPage: page - 1,
                lastPage: Math.ceil(totalItems / ITEMS_PER_PAGE),
                success: true
            });
        }

        const expenseFileData = await ExpenseFile.find({ userId: req.user._id });
        const message = 'No Expenses Present';

        res.status(200).json({
            message: message,
            expenseFileData: expenseFileData,
            userExpenses: [],
            success: true
        });
    }
    catch(err) {
        //console.log(err);
        next(err);
    }
}

exports.postExpense = async (req, res, next) => {
    const session = await mongoose.startSession();

    try {
        session.startTransaction();

        const amount = req.body.amount;
        const description = req.body.description;
        const category = req.body.category;

        const userData = [{
            amount: amount,
            description: description,
            category: category,
            userId: req.user._id
        }];

        const expenseData = await Expense.create(userData, { session });
        //console.log(expenseData);

        const updatedAmount = Number(req.user.totalExpenses) + Number(amount);        
        req.user.totalExpenses = updatedAmount;
        await req.user.save({ session });

        await session.commitTransaction();
        session.endSession();

        return res.status(201).json({
            message: 'Expense Added',
            newExpense: expenseData,
            isPremiumUser: req.user.isPremiumUser,
            success: true
        });
    }
    catch(err) {
        //console.log(err);
        await session.abortTransaction();
        session.endSession();

        if(err.name === 'ValidationError') {
            err.statusCode = 400;
        }
        next(err);
    }
}

exports.deleteExpense = async (req, res, next) => {
    const session = await mongoose.startSession();
    const expenseId =  req.params.id;
    try {
        session.startTransaction();
        const expense = await Expense.findOneAndDelete({ _id: expenseId, userId: req.user._id },{ session });
        
        if(!expense) {
            const error = new Error(`ExpenseId ${expenseId} not present`);
            error.statusCode = 404;
            throw error;
        }
 
        const updatedAmount = req.user.totalExpenses - expense.amount;
        req.user.totalExpenses = updatedAmount;
        await req.user.save({ session });

        await session.commitTransaction();
        session.endSession();

        return res.status(200).json({
            message: `ExpenseId ${expenseId} expense Deleted`,
            success: true
        });
    }
    catch(err)  {
        //console.log(err);
        await session.abortTransaction();
        session.endSession();
        next(err);
    }
}

exports.getEditExpense = async (req, res, next) => {
    const expenseId =  req.params.id;
    try {
        const expenseData = await Expense.findOne({  _id: expenseId, userId: req.user._id });

        if(!expenseData) {
            const error = new Error(`ExpenseId ${expenseId} not found`);
            error.statusCode = 404;
            throw error;
        }

        return res.status(200).json({
            message: 'Auto Filling Expense into Form from db',
            expense: expenseData,
            success: true
        });
    }
    catch(err) {
        //console.log(err);
        next(err);
    }
}

exports.postEditExpense = async (req, res, next) => {
    const session = await mongoose.startSession();
    const expenseId =  req.params.id;
    try {
        session.startTransaction();

        const updatedAmount = req.body.amount;
        const updatedDescription = req.body.description;
        const updatedCategory = req.body.category;

        const expenseData = await Expense.findOne({ _id: expenseId, userId: req.user._id }).session(session);

        if (!expenseData) {
            const error = new Error(`ExpenseId ${expenseId} not found`);
            error.statusCode = 404;
            throw error;
        }
        
        if (updatedAmount !== undefined) {
            req.user.totalExpenses = req.user.totalExpenses + (Number(updatedAmount) - expenseData.amount);
            expenseData.amount = updatedAmount;
        }
        if (updatedDescription !== undefined) {
            expenseData.description = updatedDescription;
        }
        if (updatedCategory !== undefined) {
            expenseData.category = updatedCategory;
        }
        
        await expenseData.save({ session });
        //console.log('Expense Data saved');
        
        await req.user.save({ session });
        //console.log('Total Expenses Data saved');
        
        //console.log(savedExpenseData, savedTotalExpenseData);
        
        await session.commitTransaction();
        session.endSession();
        
        return res.status(200).json({
            message: 'Expense Edited',
            editedExpense: expenseData,
            success: true
        });
    }
    catch(err) {
        //console.log(err);
        await session.abortTransaction();
        session.endSession();

        if (err.name === 'ValidationError') {
            err.statusCode = 400;
        }
        next(err);

    }
}

exports.downloadExpense = async (req, res, next) => {
    try {
        const premiumUser = req.user.isPremiumUser;
        if(!premiumUser) {
            const error = new Error(`User does not have a premium account`);
            error.statusCode = 401;
            throw error;
        }
        
        const userExpensesData = await Expense.find({ userId: req.user._id })
            .select('_id amount description category createdAt')
            .sort({ createdAt: 1 });
        
        if(userExpensesData.length > 0) {
            // Generate HTML-like structure
            const htmlContent = generateHTML(userExpensesData);
            //console.log("HTML Content created");

            // Generate PDF from HTML
            const pdfBuffer = await generatePDF(htmlContent);
            //console.log("PDF File created");
            
            // Upload PDF to S3
            const safeDate = new Date().toISOString().replace(/:/g, '-');
            const fileName = `Expense${req.user._id}/${safeDate}.pdf`;
            const fileURL = await S3Services.uploadToS3(pdfBuffer, fileName);

            if(fileURL !== undefined || fileURL !== '') {
                await ExpenseFile.create({ downloadedFileUrl: fileURL, userId: req.user._id });
            }

            res.status(201).json({ 
                message: 'File Downloaded Successfully',
                downloadedFileUrl: fileURL,
                expenses: userExpensesData,
                success: true });
        }
        else {
            res.status(200).json({
                message: 'No Expenses Found, User cannot download the file',
                expenses: userExpensesData,
                success: true
            })
        }
    }
    catch(err) {
        //console.log(err);
        next(err);
    }
}