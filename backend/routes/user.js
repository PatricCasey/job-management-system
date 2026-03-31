const express = require('express');
const router = express.Router();


const User = require('../models/User');

router.post('/register', async (req, res) => {
    const { name, birthday, address, email, phone, companies, education } = req.body;

    try {
        const user = new User({ name, birthday, address, email, phone, companies, education });
        await user.save();
        res.json({ success: true, userId: user._id });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

module.exports = router;
