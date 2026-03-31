import { useState, useEffect } from 'react';
import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';
import Paper from '@mui/material/Paper';
import CircularProgress from '@mui/material/CircularProgress';
import ResumeChart from '../components/ResumeChart';
import { getResumeCounts } from '../apiAnalytics';
import BarChartIcon from '@mui/icons-material/BarChart';

const Analytics = () => {
    const [counts, setCounts] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');

    useEffect(() => {
        async function fetchCounts() {
            setLoading(true);
            setError('');
            try {
                const data = await getResumeCounts();
                setCounts(data);
            } catch (err) {
                setError('Failed to load analytics');
            }
            setLoading(false);
        }
        fetchCounts();
    }, []);

    return (
        <Box sx={{ p: 4, maxWidth: 1000, mx: 'auto' }}>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, mb: 3 }}>
                <Box
                    sx={{
                        width: 40,
                        height: 40,
                        borderRadius: 2,
                        background: 'linear-gradient(135deg, #0d47a1, #1976d2)',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        boxShadow: '0 2px 8px rgba(13, 71, 161, 0.25)',
                    }}
                >
                    <BarChartIcon sx={{ color: '#fff', fontSize: 22 }} />
                </Box>
                <Typography variant="h5" sx={{ fontWeight: 700, color: '#263238' }}>
                    Analytics
                </Typography>
            </Box>

            <Paper
                elevation={0}
                sx={{
                    p: 3,
                    borderRadius: 3,
                    border: '1px solid rgba(0,0,0,0.06)',
                    boxShadow: '0 2px 12px rgba(0,0,0,0.04)',
                    background: '#fff',
                }}
            >
                {loading ? (
                    <Box sx={{ display: 'flex', justifyContent: 'center', py: 6 }}>
                        <CircularProgress size={36} sx={{ color: '#1565c0' }} />
                    </Box>
                ) : error ? (
                    <Typography sx={{ color: '#c62828', textAlign: 'center', py: 4 }}>{error}</Typography>
                ) : (
                    <ResumeChart data={counts} />
                )}
            </Paper>
        </Box>
    );
};

export default Analytics;
