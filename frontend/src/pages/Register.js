import { useState } from 'react';
import axios from 'axios';
import Box from '@mui/material/Box';
import TextField from '@mui/material/TextField';
import Button from '@mui/material/Button';
import Typography from '@mui/material/Typography';
import Paper from '@mui/material/Paper';
import CircularProgress from '@mui/material/CircularProgress';
import InputAdornment from '@mui/material/InputAdornment';
import Divider from '@mui/material/Divider';
import IconButton from '@mui/material/IconButton';
import PersonOutlineIcon from '@mui/icons-material/PersonOutline';
import EmailOutlinedIcon from '@mui/icons-material/EmailOutlined';
import LockOutlinedIcon from '@mui/icons-material/LockOutlined';
import PhoneOutlinedIcon from '@mui/icons-material/PhoneOutlined';
import HomeOutlinedIcon from '@mui/icons-material/HomeOutlined';
import CakeOutlinedIcon from '@mui/icons-material/CakeOutlined';
import BusinessIcon from '@mui/icons-material/Business';
import SchoolIcon from '@mui/icons-material/School';
import AddCircleOutlineIcon from '@mui/icons-material/AddCircleOutline';
import RemoveCircleOutlineIcon from '@mui/icons-material/RemoveCircleOutline';
import DescriptionIcon from '@mui/icons-material/Description';
import MenuItem from '@mui/material/MenuItem';

const Register = ({ onRegister }) => {
    const [form, setForm] = useState({
        name: '',
        birthday: '',
        address: '',
        email: '',
        phone: '',
        password: '',
        passwordConfirm: '',
        companies: [
            { name: '', start: '', end: '' }
        ],
        education: {
            bachelor: { university: '', graduation: '' },
            master: { university: '', graduation: '' }
        },
        resumeStyle: '1'
    });
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState('');

    const handleChange = (e) => {
        setForm({ ...form, [e.target.name]: e.target.value });
    };

    const handleCompanyChange = (idx, field, value) => {
        const updated = form.companies.map((c, i) =>
            i === idx ? { ...c, [field]: value } : c
        );
        setForm({ ...form, companies: updated });
    };

    const addCompany = () => {
        if (form.companies.length < 5) {
            setForm({ ...form, companies: [...form.companies, { name: '', start: '', end: '' }] });
        }
    };

    const removeCompany = (idx) => {
        if (form.companies.length > 1) {
            setForm({ ...form, companies: form.companies.filter((_, i) => i !== idx) });
        }
    };

    const handleEducationChange = (type, field, value) => {
        setForm({
            ...form,
            education: {
                ...form.education,
                [type]: {
                    ...form.education[type],
                    [field]: value
                }
            }
        });
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        setError('');
        if (form.password !== form.passwordConfirm) {
            setError('Passwords do not match');
            return;
        }
        setLoading(true);
        try {
            const { passwordConfirm, ...submitForm } = form;
            submitForm.resumeStyle = parseInt(submitForm.resumeStyle, 10) || 1;
            await axios.post('http://localhost:5000/api/auth/register', submitForm);
            onRegister();
        } catch (err) {
            setError(err.response?.data?.error || 'Registration failed');
        }
        setLoading(false);
    };

    const inputSx = {
        '& .MuiOutlinedInput-root': {
            background: '#f8fafc',
            borderRadius: 2,
            '&:hover fieldset': { borderColor: '#90caf9' },
            '&.Mui-focused fieldset': { borderColor: '#1565c0' },
        },
    };

    return (
        <Box
            sx={{
                display: 'flex',
                justifyContent: 'center',
                alignItems: 'flex-start',
                minHeight: '100vh',
                py: 4,
                background: 'linear-gradient(160deg, #e8edf5 0%, #d6e0f0 40%, #c9d6e8 100%)',
            }}
        >
            <Paper
                elevation={0}
                sx={{
                    p: 0,
                    width: '100%',
                    maxWidth: 680,
                    borderRadius: 4,
                    background: '#fff',
                    boxShadow: '0 12px 40px rgba(0,0,0,0.08), 0 4px 12px rgba(0,0,0,0.04)',
                    overflow: 'hidden',
                }}
            >
                {/* Top accent bar */}
                <Box
                    sx={{
                        height: 6,
                        background: 'linear-gradient(90deg, #0d47a1, #1565c0, #1976d2, #42a5f5)',
                    }}
                />

                <Box sx={{ p: 4 }}>
                    {/* Logo and Title */}
                    <Box sx={{ textAlign: 'center', mb: 3 }}>
                        <Box
                            sx={{
                                width: 56,
                                height: 56,
                                borderRadius: 3,
                                background: 'linear-gradient(135deg, #0d47a1, #1976d2)',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                mx: 'auto',
                                mb: 2,
                                boxShadow: '0 4px 14px rgba(13, 71, 161, 0.3)',
                            }}
                        >
                            <DescriptionIcon sx={{ color: '#fff', fontSize: 28 }} />
                        </Box>
                        <Typography variant="h5" sx={{ fontWeight: 800, color: '#1a237e', letterSpacing: '-0.5px' }}>
                            Create Account
                        </Typography>
                        <Typography variant="body2" sx={{ color: '#78909c', mt: 0.5 }}>
                            Set up your profile to start generating resumes
                        </Typography>
                    </Box>

                    <form onSubmit={handleSubmit}>
                        {/* Personal Info Section */}
                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 2, mt: 1 }}>
                            <PersonOutlineIcon sx={{ color: '#1565c0', fontSize: 20 }} />
                            <Typography variant="subtitle1" sx={{ fontWeight: 700, color: '#1565c0', fontSize: '0.95rem' }}>
                                Personal Information
                            </Typography>
                        </Box>

                        <Box sx={{ display: 'flex', gap: 2 }}>
                            <TextField
                                name="name"
                                label="Full Name"
                                value={form.name}
                                onChange={handleChange}
                                fullWidth
                                margin="dense"
                                required
                                size="small"
                                InputProps={{
                                    startAdornment: <InputAdornment position="start"><PersonOutlineIcon sx={{ color: '#90a4ae', fontSize: 18 }} /></InputAdornment>,
                                }}
                                sx={inputSx}
                            />
                            <TextField
                                name="birthday"
                                label="Birthday"
                                type="month"
                                value={form.birthday}
                                onChange={handleChange}
                                fullWidth
                                margin="dense"
                                required
                                size="small"
                                InputLabelProps={{ shrink: true }}
                                InputProps={{
                                    startAdornment: <InputAdornment position="start"><CakeOutlinedIcon sx={{ color: '#90a4ae', fontSize: 18 }} /></InputAdornment>,
                                }}
                                sx={inputSx}
                            />
                        </Box>

                        <TextField
                            name="address"
                            label="Address"
                            value={form.address}
                            onChange={handleChange}
                            fullWidth
                            margin="dense"
                            required
                            size="small"
                            InputProps={{
                                startAdornment: <InputAdornment position="start"><HomeOutlinedIcon sx={{ color: '#90a4ae', fontSize: 18 }} /></InputAdornment>,
                            }}
                            sx={inputSx}
                        />

                        <Box sx={{ display: 'flex', gap: 2 }}>
                            <TextField
                                name="email"
                                label="Email"
                                type="email"
                                value={form.email}
                                onChange={handleChange}
                                fullWidth
                                margin="dense"
                                required
                                size="small"
                                InputProps={{
                                    startAdornment: <InputAdornment position="start"><EmailOutlinedIcon sx={{ color: '#90a4ae', fontSize: 18 }} /></InputAdornment>,
                                }}
                                sx={inputSx}
                            />
                            <TextField
                                name="phone"
                                label="Phone"
                                value={form.phone}
                                onChange={handleChange}
                                fullWidth
                                margin="dense"
                                required
                                size="small"
                                InputProps={{
                                    startAdornment: <InputAdornment position="start"><PhoneOutlinedIcon sx={{ color: '#90a4ae', fontSize: 18 }} /></InputAdornment>,
                                }}
                                sx={inputSx}
                            />
                        </Box>

                        <Box sx={{ display: 'flex', gap: 2 }}>
                            <TextField
                                name="password"
                                label="Password"
                                type="password"
                                value={form.password}
                                onChange={handleChange}
                                fullWidth
                                margin="dense"
                                required
                                size="small"
                                InputProps={{
                                    startAdornment: <InputAdornment position="start"><LockOutlinedIcon sx={{ color: '#90a4ae', fontSize: 18 }} /></InputAdornment>,
                                }}
                                sx={inputSx}
                            />
                            <TextField
                                name="passwordConfirm"
                                label="Confirm Password"
                                type="password"
                                value={form.passwordConfirm}
                                onChange={handleChange}
                                fullWidth
                                margin="dense"
                                required
                                size="small"
                                InputProps={{
                                    startAdornment: <InputAdornment position="start"><LockOutlinedIcon sx={{ color: '#90a4ae', fontSize: 18 }} /></InputAdornment>,
                                }}
                                sx={inputSx}
                            />
                        </Box>

                        {/* Companies Section */}
                        <Divider sx={{ my: 3 }} />
                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 2 }}>
                            <BusinessIcon sx={{ color: '#1565c0', fontSize: 20 }} />
                            <Typography variant="subtitle1" sx={{ fontWeight: 700, color: '#1565c0', fontSize: '0.95rem' }}>
                                Work Experience
                            </Typography>
                        </Box>

                        {form.companies.map((company, idx) => (
                            <Paper
                                key={idx}
                                elevation={0}
                                sx={{
                                    p: 2,
                                    mb: 1.5,
                                    border: '1px solid #e3f2fd',
                                    borderRadius: 2.5,
                                    background: '#fafcff',
                                    transition: 'border-color 0.2s',
                                    '&:hover': { borderColor: '#90caf9' },
                                }}
                            >
                                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 1 }}>
                                    <Typography variant="caption" sx={{ fontWeight: 600, color: '#546e7a' }}>
                                        Company #{idx + 1}
                                    </Typography>
                                    {form.companies.length > 1 && (
                                        <IconButton
                                            size="small"
                                            onClick={() => removeCompany(idx)}
                                            sx={{ ml: 'auto', color: '#ef5350', '&:hover': { background: '#fce4ec' } }}
                                        >
                                            <RemoveCircleOutlineIcon fontSize="small" />
                                        </IconButton>
                                    )}
                                </Box>
                                <Box sx={{ display: 'flex', gap: 1.5 }}>
                                    <TextField
                                        label="Company Name"
                                        value={company.name}
                                        onChange={e => handleCompanyChange(idx, 'name', e.target.value)}
                                        required
                                        size="small"
                                        sx={{ flex: 2, ...inputSx }}
                                    />
                                    <TextField
                                        label="Start"
                                        type="month"
                                        value={company.start}
                                        onChange={e => handleCompanyChange(idx, 'start', e.target.value)}
                                        required
                                        size="small"
                                        sx={{ flex: 1, ...inputSx }}
                                        InputLabelProps={{ shrink: true }}
                                    />
                                    <TextField
                                        label="End"
                                        type="month"
                                        value={company.end}
                                        onChange={e => handleCompanyChange(idx, 'end', e.target.value)}
                                        required
                                        size="small"
                                        sx={{ flex: 1, ...inputSx }}
                                        InputLabelProps={{ shrink: true }}
                                    />
                                </Box>
                            </Paper>
                        ))}
                        {form.companies.length < 5 && (
                            <Button
                                type="button"
                                onClick={addCompany}
                                startIcon={<AddCircleOutlineIcon />}
                                sx={{
                                    mt: 0.5,
                                    color: '#1565c0',
                                    fontWeight: 600,
                                    textTransform: 'none',
                                    borderRadius: 2,
                                    '&:hover': { background: '#e3f2fd' },
                                }}
                            >
                                Add Company
                            </Button>
                        )}

                        {/* Education Section */}
                        <Divider sx={{ my: 3 }} />
                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 2 }}>
                            <SchoolIcon sx={{ color: '#1565c0', fontSize: 20 }} />
                            <Typography variant="subtitle1" sx={{ fontWeight: 700, color: '#1565c0', fontSize: '0.95rem' }}>
                                Education
                            </Typography>
                        </Box>

                        <Paper
                            elevation={0}
                            sx={{
                                p: 2,
                                mb: 1.5,
                                border: '1px solid #e3f2fd',
                                borderRadius: 2.5,
                                background: '#fafcff',
                                transition: 'border-color 0.2s',
                                '&:hover': { borderColor: '#90caf9' },
                            }}
                        >
                            <Typography variant="caption" sx={{ fontWeight: 600, color: '#546e7a', mb: 1, display: 'block' }}>
                                Bachelor's Degree
                            </Typography>
                            <Box sx={{ display: 'flex', gap: 1.5 }}>
                                <TextField
                                    label="University Name"
                                    value={form.education.bachelor.university}
                                    onChange={e => handleEducationChange('bachelor', 'university', e.target.value)}
                                    fullWidth
                                    size="small"
                                    required
                                    sx={inputSx}
                                />
                                <TextField
                                    label="Graduation Date"
                                    type="month"
                                    value={form.education.bachelor.graduation}
                                    onChange={e => handleEducationChange('bachelor', 'graduation', e.target.value)}
                                    size="small"
                                    required
                                    InputLabelProps={{ shrink: true }}
                                    sx={{ minWidth: 180, ...inputSx }}
                                />
                            </Box>
                        </Paper>

                        <Paper
                            elevation={0}
                            sx={{
                                p: 2,
                                mb: 1.5,
                                border: '1px solid #e3f2fd',
                                borderRadius: 2.5,
                                background: '#fafcff',
                                transition: 'border-color 0.2s',
                                '&:hover': { borderColor: '#90caf9' },
                            }}
                        >
                            <Typography variant="caption" sx={{ fontWeight: 600, color: '#546e7a', mb: 1, display: 'block' }}>
                                Master's Degree (optional)
                            </Typography>
                            <Box sx={{ display: 'flex', gap: 1.5 }}>
                                <TextField
                                    label="University Name"
                                    value={form.education.master.university}
                                    onChange={e => handleEducationChange('master', 'university', e.target.value)}
                                    fullWidth
                                    size="small"
                                    sx={inputSx}
                                />
                                <TextField
                                    label="Graduation Date"
                                    type="month"
                                    value={form.education.master.graduation}
                                    onChange={e => handleEducationChange('master', 'graduation', e.target.value)}
                                    size="small"
                                    InputLabelProps={{ shrink: true }}
                                    sx={{ minWidth: 180, ...inputSx }}
                                />
                            </Box>
                        </Paper>

                        {/* Resume Style Section */}
                        <Divider sx={{ my: 3 }} />
                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 2 }}>
                            <DescriptionIcon sx={{ color: '#1565c0', fontSize: 20 }} />
                            <Typography variant="subtitle1" sx={{ fontWeight: 700, color: '#1565c0', fontSize: '0.95rem' }}>
                                Resume Style
                            </Typography>
                        </Box>

                        <TextField
                            name="resumeStyle"
                            label="Resume Template"
                            value={form.resumeStyle}
                            onChange={handleChange}
                            fullWidth
                            margin="dense"
                            size="small"
                            select
                            sx={inputSx}
                        >
                            <MenuItem value="1">Style 1 — Classic (Maroon)</MenuItem>
                            <MenuItem value="2">Style 2 — Modern (Blue)</MenuItem>
                            <MenuItem value="3">Style 3 — Two-Column (Enhancv)</MenuItem>
                        </TextField>

                        {/* Submit */}
                        <Box sx={{ mt: 4, position: 'relative' }}>
                            <Button
                                type="submit"
                                variant="contained"
                                fullWidth
                                disabled={loading}
                                sx={{
                                    background: 'linear-gradient(135deg, #0d47a1 0%, #1565c0 50%, #1976d2 100%)',
                                    color: '#fff',
                                    fontWeight: 700,
                                    fontSize: '0.95rem',
                                    py: 1.5,
                                    borderRadius: 2.5,
                                    textTransform: 'none',
                                    boxShadow: '0 4px 14px 0 rgba(13, 71, 161, 0.3)',
                                    transition: 'all 0.3s ease',
                                    '&:hover': {
                                        background: 'linear-gradient(135deg, #002171 0%, #0d47a1 50%, #1565c0 100%)',
                                        boxShadow: '0 6px 20px 0 rgba(13, 71, 161, 0.4)',
                                        transform: 'translateY(-1px)',
                                    },
                                }}
                            >
                                {loading ? 'Creating account...' : 'Create Account'}
                            </Button>
                            {loading && (
                                <CircularProgress size={24} sx={{ position: 'absolute', top: '50%', left: '50%', mt: '-12px', ml: '-12px', color: '#fff' }} />
                            )}
                        </Box>

                        {error && (
                            <Paper
                                elevation={0}
                                sx={{
                                    mt: 2,
                                    p: 1.5,
                                    background: '#fce4ec',
                                    borderRadius: 2,
                                    border: '1px solid #ef9a9a',
                                    textAlign: 'center',
                                }}
                            >
                                <Typography sx={{ color: '#c62828', fontWeight: 500, fontSize: '0.85rem' }}>{error}</Typography>
                            </Paper>
                        )}
                    </form>
                </Box>
            </Paper>
        </Box>
    );
};

export default Register;
