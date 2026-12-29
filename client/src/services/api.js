const rawApiUrl = (import.meta.env.VITE_API_URL || '').trim().replace(/\/+$/, '');
const API_BASE = rawApiUrl
  ? (rawApiUrl.endsWith('/api') ? rawApiUrl : `${rawApiUrl}/api`)
  : '/api';

function getAuthHeaders() {
  const token = localStorage.getItem('tracktuner_token');
  return {
    'Content-Type': 'application/json',
    ...(token ? { 'Authorization': `Bearer ${token}` } : {})
  };
}

async function handleResponse(res) {
  const contentType = res.headers.get('content-type');
  let data = {};

  if (contentType && contentType.includes('application/json')) {
    data = await res.json();
  } else {
    const text = await res.text();
    if (!res.ok) {
      throw new Error(`Server returned status ${res.status}: Route not found on backend.`);
    }
    return { message: text };
  }

  if (!res.ok) {
    throw new Error(data.error || data.message || 'API Request failed');
  }
  return data;
}

export const api = {
  // AUTH
  async login(credentials) {
    const res = await fetch(`${API_BASE}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(credentials)
    });
    return handleResponse(res);
  },

  async registerStudent(studentData) {
    const res = await fetch(`${API_BASE}/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(studentData)
    });
    return handleResponse(res);
  },

  async getMe() {
    const res = await fetch(`${API_BASE}/auth/me`, {
      headers: getAuthHeaders()
    });
    return handleResponse(res);
  },

  // STUDENT
  async getStudentDashboard() {
    const res = await fetch(`${API_BASE}/students/dashboard`, {
      headers: getAuthHeaders()
    });
    return handleResponse(res);
  },

  async getStudentNotifications() {
    const res = await fetch(`${API_BASE}/students/notifications`, {
      headers: getAuthHeaders()
    });
    return handleResponse(res);
  },

  async markNotificationRead(id) {
    const res = await fetch(`${API_BASE}/students/notifications/${id}/read`, {
      method: 'PATCH',
      headers: getAuthHeaders()
    });
    return handleResponse(res);
  },

  // DRIVER
  async getDriverDashboard() {
    const res = await fetch(`${API_BASE}/drivers/dashboard`, {
      headers: getAuthHeaders()
    });
    return handleResponse(res);
  },

  async startTrip(tripType = 'pickup') {
    const res = await fetch(`${API_BASE}/drivers/start-trip`, {
      method: 'POST',
      headers: getAuthHeaders(),
      body: JSON.stringify({ tripType })
    });
    return handleResponse(res);
  },

  async stopTrip() {
    const res = await fetch(`${API_BASE}/drivers/stop-trip`, {
      method: 'POST',
      headers: getAuthHeaders()
    });
    return handleResponse(res);
  },

  async reportDelay(payload) {
    const res = await fetch(`${API_BASE}/drivers/report-delay`, {
      method: 'POST',
      headers: getAuthHeaders(),
      body: JSON.stringify(payload)
    });
    return handleResponse(res);
  },

  async reportProblem(payload) {
    const res = await fetch(`${API_BASE}/drivers/report-problem`, {
      method: 'POST',
      headers: getAuthHeaders(),
      body: JSON.stringify(payload)
    });
    return handleResponse(res);
  },

  async requestDriverChange(payload) {
    const res = await fetch(`${API_BASE}/drivers/driver-change`, {
      method: 'POST',
      headers: getAuthHeaders(),
      body: JSON.stringify(payload)
    });
    return handleResponse(res);
  },

  async pingDriverLocation(coords) {
    const res = await fetch(`${API_BASE}/drivers/location-ping`, {
      method: 'POST',
      headers: getAuthHeaders(),
      body: JSON.stringify(coords)
    });
    return handleResponse(res);
  },

  // ADMIN
  async getAdminOverview() {
    const res = await fetch(`${API_BASE}/admin/overview`, {
      headers: getAuthHeaders()
    });
    return handleResponse(res);
  },

  async getPendingStudents() {
    const res = await fetch(`${API_BASE}/admin/pending-students`, {
      headers: getAuthHeaders()
    });
    return handleResponse(res);
  },

  async approveStudent(studentId, assignmentData) {
    const res = await fetch(`${API_BASE}/admin/students/${studentId}/approve`, {
      method: 'POST',
      headers: getAuthHeaders(),
      body: JSON.stringify(assignmentData)
    });
    return handleResponse(res);
  },

  async deactivateStudent(studentId) {
    const res = await fetch(`${API_BASE}/admin/students/${studentId}/deactivate`, {
      method: 'POST',
      headers: getAuthHeaders()
    });
    return handleResponse(res);
  },

  // Delete Student
  async deleteStudent(studentId) {
    const res = await fetch(`${API_BASE}/admin/students/${studentId}`, {
      method: 'DELETE',
      headers: getAuthHeaders()
    });
    return handleResponse(res);
  },

  async getAdminDrivers() {
    const res = await fetch(`${API_BASE}/admin/drivers`, {
      headers: getAuthHeaders()
    });
    return handleResponse(res);
  },

  async createDriver(driverData) {
    const res = await fetch(`${API_BASE}/admin/drivers`, {
      method: 'POST',
      headers: getAuthHeaders(),
      body: JSON.stringify(driverData)
    });
    return handleResponse(res);
  },

  // Delete Driver
  async deleteDriver(driverId) {
    const res = await fetch(`${API_BASE}/admin/drivers/${driverId}`, {
      method: 'DELETE',
      headers: getAuthHeaders()
    });
    return handleResponse(res);
  },

  async toggleDriverActive(driverTableId) {
    const res = await fetch(`${API_BASE}/admin/drivers/${driverTableId}/toggle-active`, {
      method: 'PATCH',
      headers: getAuthHeaders()
    });
    return handleResponse(res);
  },

  async getAdminBuses() {
    const res = await fetch(`${API_BASE}/admin/buses`, {
      headers: getAuthHeaders()
    });
    return handleResponse(res);
  },

  async createBus(busData) {
    const res = await fetch(`${API_BASE}/admin/buses`, {
      method: 'POST',
      headers: getAuthHeaders(),
      body: JSON.stringify(busData)
    });
    return handleResponse(res);
  },

  // Delete Bus
  async deleteBus(busId) {
    const res = await fetch(`${API_BASE}/admin/buses/${busId}`, {
      method: 'DELETE',
      headers: getAuthHeaders()
    });
    return handleResponse(res);
  },

  async createRoute(routeData) {
    const res = await fetch(`${API_BASE}/admin/routes`, {
      method: 'POST',
      headers: getAuthHeaders(),
      body: JSON.stringify(routeData)
    });
    return handleResponse(res);
  },

  // Smart Delete Route (Tries admin route first, then public route path as fallback)
  async deleteRoute(routeId) {
    let res = await fetch(`${API_BASE}/admin/routes/${routeId}`, {
      method: 'DELETE',
      headers: getAuthHeaders()
    });

    if (res.status === 404) {
      // Fallback if backend route uses /api/routes/:id instead
      res = await fetch(`${API_BASE}/routes/${routeId}`, {
        method: 'DELETE',
        headers: getAuthHeaders()
      });
    }

    const text = await res.text();
    if (!res.ok) {
      console.error("Delete Route Error Response:", text);
      throw new Error(text || 'Failed to delete route');
    }
    return text ? JSON.parse(text) : { success: true };
  },

  async addBoardingPoint(routeId, bpData) {
    const res = await fetch(`${API_BASE}/admin/routes/${routeId}/boarding-points`, {
      method: 'POST',
      headers: getAuthHeaders(),
      body: JSON.stringify(bpData)
    });
    return handleResponse(res);
  },

  // Delete Individual Stop / Boarding Point
  async deleteBoardingPoint(routeId, stopId) {
    let res = await fetch(`${API_BASE}/admin/routes/${routeId}/boarding-points/${stopId}`, {
      method: 'DELETE',
      headers: getAuthHeaders()
    });

    if (res.status === 404) {
      res = await fetch(`${API_BASE}/routes/${routeId}/stops/${stopId}`, {
        method: 'DELETE',
        headers: getAuthHeaders()
      });
    }

    const text = await res.text();
    if (!res.ok) {
      console.error("Delete Stop Error Response:", text);
      throw new Error(text || 'Failed to delete stop');
    }
    return text ? JSON.parse(text) : { success: true };
  },

  async getAdminStudents() {
    const res = await fetch(`${API_BASE}/admin/students`, {
      headers: getAuthHeaders()
    });
    return handleResponse(res);
  },

  // PARENT
  async getParentDashboard() {
    const res = await fetch(`${API_BASE}/parents/dashboard`, {
      headers: getAuthHeaders()
    });
    return handleResponse(res);
  },

  // ROUTES
  async getAllRoutes() {
    const res = await fetch(`${API_BASE}/routes`);
    return handleResponse(res);
  }
};