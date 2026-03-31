import requests
from config import API_BASE_URL


class APIClient:
    def __init__(self):
        self.base_url = API_BASE_URL
        self.session = requests.Session()

    def login(self, email: str, password: str) -> dict:
        """Login user and return user data"""
        response = self.session.post(
            f"{self.base_url}/auth/login",
            json={"email": email, "password": password}
        )
        response.raise_for_status()
        return response.json()

    def register(self, data: dict) -> dict:
        """Register new user"""
        response = self.session.post(
            f"{self.base_url}/auth/register",
            json=data
        )
        response.raise_for_status()
        return response.json()

    def generate_resume(self, user_id: str, job_url: str, job_desc: str) -> bytes:
        """Generate resume and return PDF bytes"""
        response = self.session.post(
            f"{self.base_url}/resume/generate",
            json={"userId": user_id, "jobUrl": job_url, "jobDesc": job_desc}
        )
        response.raise_for_status()
        return response.content

    def get_resume_counts(self) -> list:
        """Get analytics data - resume counts per day"""
        response = self.session.get(f"{self.base_url}/analytics/resume-counts")
        response.raise_for_status()
        return response.json()

    def search_resumes(self, user_id: str, keyword: str = "", page: int = 1) -> dict:
        """Search resumes by keyword"""
        response = self.session.get(
            f"{self.base_url}/resume/search",
            params={"userId": user_id, "keyword": keyword, "page": page}
        )
        response.raise_for_status()
        return response.json()


# Global API client instance
api = APIClient()
