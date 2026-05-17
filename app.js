const path = require('path');
const dotenv = require('dotenv');
const fs = require('fs');
const express = require('express');
dotenv.config({ path: './.env' });
const cors = require('cors');

const morgan = require('morgan');

const errorController = require("./controllers/error");
const mongoose = require('mongoose');

const Port = process.env.PORT || 3000;

const app = express();

app.use(cors());

const userRoutes = require('./routes/user');
const expenseRoutes = require('./routes/expense');
const purchaseRoutes = require('./routes/purchase');
const premiumFeatureRoutes = require('./routes/premiumFeature');
const forgotPasswordRoutes = require('./routes/forgotPassword');

const accessLogStream = fs.createWriteStream(
    path.join(__dirname, 'access.log'),
    { flags: 'a' }
);

app.use(morgan('combined', { stream: accessLogStream }));

app.use(express.json());

app.use('/user', userRoutes);
app.use('/expense', expenseRoutes);
app.use('/purchase', purchaseRoutes);
app.use('/premium', premiumFeatureRoutes);
app.use('/password', forgotPasswordRoutes);

app.use(express.static(path.join(__dirname, 'public')));

//Error Handle for throwing errors manually
app.use((err, req, res, next) => {  
    //console.error(err.stack);
    const statusCode = err.statusCode || 500;
    //console.log(err.errors[0].type);

    res.status(statusCode).json({ 
        err: err,
        message: err.message,
        status: statusCode >= 400 && statusCode < 500 ? 'fail' : 'error',
        success: false
    });
  });

app.use(errorController.get404);

mongoose.connect(process.env.DB_URL)
.then(() => {
    app.listen(Port, () => {
        console.log(`Server listening at PORT ${Port}`);
    });
})
.catch(err => {
    console.log(err);
})