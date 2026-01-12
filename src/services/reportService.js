import api from './api';

export async function generateReport(selectedDevice, selectedDate) {
  try {
    // Format date as DDMMMYYYY (e.g., 04JUN2025)
    const dateObj = new Date(selectedDate);
    const day = String(dateObj.getDate()).padStart(2, '0');
    const month = dateObj.toLocaleString('en-US', { month: 'short' }).toUpperCase();
    const year = dateObj.getFullYear();
    const formattedDate = `${day}${month}${year}`;
    // 1. Trigger report generation
    const response = await api.post('/generate-report', { selectedDevice, date: formattedDate });
    const { filename } = response.data;

    // 2. Download the report
    const downloadUrl = `${api.defaults.baseURL.replace('/api', '')}/api/download-report?filename=${encodeURIComponent(filename)}`;
    window.open(downloadUrl, '_blank'); // Opens the PDF in a new tab or triggers download

    return { success: true, message: 'Report generated and download started.' };
  } catch (error) {
    // Log detailed error to the browser console
    if (error.response) {
      console.error('Report generation failed:', error.response.data);
    } else {
      console.error('Report generation failed:', error);
    }
    throw error;
  }
} 