from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    environment: str = "local"
    database_url: str = "postgresql+psycopg://boundary:boundary@localhost:5432/boundary"
    # JWT validation (Supabase Auth). All three are required outside tests.
    jwks_url: str = ""
    jwt_issuer: str = ""
    jwt_audience: str = "authenticated"
    # Comma-separated browser origins allowed to call the API (web app). Empty = none.
    cors_origins: str = ""
    # Real-money / ad / voucher features stay off until explicitly approved.
    feature_purchases: bool = False
    feature_rewarded_ads: bool = False
    feature_sponsors: bool = False
    feature_vouchers: bool = False
    # Shared secret for the rewarded-video callback. Empty = the callback endpoint is disabled.
    ads_callback_secret: str = ""


settings = Settings()
