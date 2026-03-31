import axios from 'axios';

const API_URL = 'http://localhost:5000/api';

export const generateResume = async (userId, jobUrl, jobDesc) => {
    const res = await axios.post(`${API_URL}/resume/generate`, { userId, jobUrl, jobDesc }, { responseType: 'blob' });
    return res.data;
};
