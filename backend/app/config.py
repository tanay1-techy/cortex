import os

class Settings:
    PROJECT_NAME: str = "Cortex AI - Autonomous Business Operating System"
    DATABASE_URL: str = os.getenv("DATABASE_URL", "sqlite:///./cortex_ai.db")
    JWT_SECRET: str = os.getenv("JWT_SECRET", "super-secret-cortex-ai-key-for-local-development")
    JWT_ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 60 * 24  # 1 day for demo ease
    
    # AI Keys
    OPENAI_API_KEY: str = os.getenv("OPENAI_API_KEY", "")
    
    # Running modes
    LOCAL_MODE: bool = os.getenv("LOCAL_MODE", "true").lower() == "true"

settings = Settings()
