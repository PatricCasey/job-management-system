import axios from 'axios';

const API_URL = 'http://localhost:5000/api';

export const registerUser = async (data) => {
    const res = await axios.post(`${API_URL}/user/register`, data);
    return res.data;
};
