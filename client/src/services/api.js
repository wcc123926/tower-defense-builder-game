import axios from 'axios';

const API_BASE_URL = 'http://localhost:3001/api';

export const api = {
  async getLevels() {
    const response = await axios.get(`${API_BASE_URL}/levels`);
    return response.data;
  },

  async getLevel(id) {
    const response = await axios.get(`${API_BASE_URL}/levels/${id}`);
    return response.data;
  },

  async getLatestResult() {
    try {
      const response = await axios.get(`${API_BASE_URL}/results/latest`);
      return response.data;
    } catch (error) {
      console.error('Error fetching latest result:', error);
      return null;
    }
  },

  async saveResult(result) {
    try {
      const response = await axios.post(`${API_BASE_URL}/results`, result);
      return response.data;
    } catch (error) {
      console.error('Error saving result:', error);
      throw error;
    }
  }
};
