const User = require('../models/user');
const mongoose = require('mongoose');

exports.getUserLeaderBoard = async (req, res, next) => {
    try {
        const leaderBoardOfUsers = await User.find({})
            .select('fullName totalExpenses -_id') 
            .sort({ totalExpenses: -1 });

        //console.log(leaderBoardOfUsers);
        res.status(200).json({ 
            leaderBoardOfUsers: leaderBoardOfUsers,
            success: true
        });
    } 
    catch (err) {
        //console.log(err);
        next(err);
    }
}