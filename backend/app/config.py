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
    # Per-club limit on live seasons (a policy, not a rule: CLAUDE.md amendment b). Platform default 50.
    max_live_seasons: int = 50
    # Shared secret for the rewarded-video callback. Empty = the callback endpoint is disabled.
    ads_callback_secret: str = ""
    # Server-only. Lets the deletion job remove a person's login record from Supabase Auth. Empty = the job
    # does nothing (login records are kept). Never sent to the browser or logged.
    supabase_url: str = ""
    supabase_service_role_key: str = ""


settings = Settings()
