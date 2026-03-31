const express = require('express');
const router = express.Router();
const Resume = require('../models/Resume');

router.get('/resume-counts', async (req, res) => {
    try {
        const counts = await Resume.aggregate([
            {
                $group: {
                    _id: { $dateToString: { format: "%Y-%m-%d", date: "$createdAt" } },
                    count: { $sum: 1 }
                }
            },
            { $sort: { _id: 1 } }
        ]);
        res.json(counts.map(row => ({ date: row._id, count: row.count })));
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

module.exports = router;
