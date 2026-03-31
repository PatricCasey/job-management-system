import axios from 'axios';

const API_URL = 'http://localhost:5000/api';

export const getResumeCounts = async () => {
    const res = await axios.get(`${API_URL}/analytics/resume-counts`);
    return res.data;
};
