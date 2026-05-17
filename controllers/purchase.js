const Razorpay = require('razorpay');
const Order = require('../models/order');
const { generateAccessToken } = require('../util/jwtUtil');

exports.purchasePremium = async (req, res) => {
    try {
        const rzp = new Razorpay({
            key_id: process.env.RAZORPAY_KEY_ID,
            key_secret: process.env.RAZOR_KEY_SECRET
        })

        const amount = 2500;

        const order = await rzp.orders.create({ amount, currency: "INR" });
        const newOrder = await Order.create({ orderid: order.id, status: 'PENDING', userId: req.user._id });
        
        await newOrder.save();

        return res.status(201).json({ 
            order, 
            key_id: rzp.key_id, 
            success: true 
        });
    } catch(err) {
        //console.log(err);
        res.status(403).json({ message: 'Something went wrong', err: err, success: false });
    }
}

exports.updateTransactionStatus = async (req, res, next) => {
    try {
        const { payment_id, order_id, status } = req.body;
        
        if(status === "SUCCESS")
        {
            const updateOrderPromise = Order.updateOne(
                { orderid: order_id },
                { $set: { paymentid: payment_id, status: 'SUCCESSFUL' } }
            );
            const updateUserPromise = req.user.updateOne({ $set: { isPremiumUser: true } });
            
            await Promise.all([updateOrderPromise, updateUserPromise]);

            return res.status(202).json({ 
                success: true, 
                message: "Transaction Successful", 
                token: generateAccessToken(req.user._id, req.user.fullName, req.user.isPremiumUser) 
            });
        }
        else if(status === "FAILED")
        {
            const result = await Order.updateOne(
                { orderid: order_id },
                { $set: { paymentid: payment_id, status: 'FAILED' } }
            );

            if (result.matchedCount === 0) {
                throw new Error('Order not updated, Something went wrong');
            }

            return res.status(403).json({
                success: false, 
                message: "Transaction Failed"
            });
        }
    }
    catch (err) {
        //console.log(err);
        next(err);
    }
}