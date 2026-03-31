const mongoose = require('mongoose');

const CompanySchema = new mongoose.Schema({
    name: String,
    start: String,
    end: String
});

const UserSchema = new mongoose.Schema({
    name: String,
    birthday: Date,
    address: String,
    email: String,
    phone: String,
    companies: [CompanySchema],
    education: {
        bachelor: {
            university: String,
            graduation: String
        },
        master: {
            university: String,
            graduation: String
        }
    },
    password: String,
    resumeStyle: { type: Number, default: 1 }
});

module.exports = mongoose.model('User', UserSchema);
