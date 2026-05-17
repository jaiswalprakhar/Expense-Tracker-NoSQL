const User = require('../models/user');
const ForgotPassword = require('../models/forgotPassword');
const { generatePasswordHash } = require('../util/pwdUtil');

const { randomUUID } = require('crypto');
const bcrypt = require('bcrypt');
const brevoEmail = require('../util/brevoEmail');
const mongoose = require('mongoose');

exports.forgotPassword = async (req, res, next) => {
    const emailId = req.body.emailId;
    try {
        const user = await User.findOne({ emailId: emailId }, '_id');

        if (!user) {
            const error = new Error('User not found');
            error.statusCode = 404;
            throw error;
        }

        const id = randomUUID();
        //console.log(id);
        
        const expiresBy = new Date(Date.now() + 3600000);
        //console.log(expiresBy);

        const forgotPasswordData = { 
            _id: id,
            isActive: true,
            expiresBy: expiresBy,
            userId: user._id
        }

        const forgotPasswordRequestCreated = await ForgotPassword.create(forgotPasswordData);

        if(!forgotPasswordRequestCreated) {
            const error = new Error('Unable to create Reset Link');
            error.statusCode = 403;
            throw error;
        }
        
        const brevoEmailSent = await brevoEmail(emailId, id);
        
        if(brevoEmailSent)  {
            //console.log('Reset Password link sent on EmailID');
            res.status(200).json({ 
                message: 'Reset Password link sent on EmailID',
                success: true
             })
        }
    }
    catch(err) {
        //console.log(err);
        next(err);
    }
}

exports.updatePassword = async (req, res, next) => {
    const session = await mongoose.startSession();
    session.startTransaction();
    try {
        const { newPassword } = req.body;
        
        if(!newPassword || (newPassword.length < 8 || newPassword.length > 15)) {
            const error = new Error('Password should be 8 to 15 characters long');
            error.statusCode = 400;
            throw error;
        }
        const { uuid } = req.query;
        console.log(uuid);

        const forgotPasswordRequest = await ForgotPassword.findOne({ _id: uuid })
            .populate({
                path: 'userId',
                select: 'password'
            })
            .session(session);
            console.log(forgotPasswordRequest);
        if(!forgotPasswordRequest)  {
            const error = new Error('change password link is incorrect');
            error.statusCode = 404;
            throw error;
        }

        const user = forgotPasswordRequest.userId;
        console.log(user);
        if(!user) {
            const error = new Error('Email ID not found');
            error.statusCode = 404;
            throw error;
        }

        let newPasswordUpdated;
        const userNewPassword = await generatePasswordHash(newPassword);
        user.password = userNewPassword;
        await user.save({ session });
        
        forgotPasswordRequest.isActive = false;
        await forgotPasswordRequest.save({ session });

        await session.commitTransaction();
        session.endSession();

        return res.status(200).json({ 
            message: 'Password Updated, now go to login page',
            success: true
         });
    }
    catch (err) {
        //console.log(err);
        await session.abortTransaction();
        session.endSession();
        next(err);
    }   
}