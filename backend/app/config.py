from typing import Literal

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    # Fail closed: unset means production. Local dev, CI and tests set ENVIRONMENT=local (or test) explicitly;
    # anything other than local/test requires JWKS_URL and JWT_ISSUER at startup (app.main.create_app).
    environment: str = "production"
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
    # Quick leagues (host clubs fill every other seat) one club may run at once. A policy, default 2.
    max_play_now: int = 2
    # Collusion limit (flag receive_cap, default off): most trade top-up purse one club may receive per window.
    # Values come from docs/economy-sim-report.md (600 L per 28 days); the founder approves them before the flag is on.
    # Staff console (flag staff_console, default off): require a second factor (Supabase aal2 claim).
    staff_require_mfa: bool = True
    receive_cap_lakh: int = 600
    receive_cap_days: int = 28
    # Shared secret for the rewarded-video callback. Empty = the callback endpoint is disabled.
    ads_callback_secret: str = ""
    # Ad integrity (policy adint-v1). "live" takes effect only when environment is "production"; anywhere else ads
    # are test ads. In production, "test" refuses all offers, so test ads never pay real rewards.
    ads_mode: Literal["test", "live"] = "test"
    # Proxies in front of the API that append to X-Forwarded-For (Render: 1). The client network is read that many
    # entries from the right; 0 ignores the header and uses the socket peer.
    ads_trusted_proxy_hops: int = 1
    # Server-only. Lets the deletion job remove a person's login record from Supabase Auth. Empty = the job
    # does nothing (login records are kept). Never sent to the browser or logged.
    supabase_url: str = ""
    supabase_service_role_key: str = ""
    # Free hosting (flag, default off): run the worker loop inside the API process, because free Render has no
    # background worker. Only with ONE API process and no separate worker. Founder approved 2027-01-01.
    embedded_worker: bool = False
    # Set by Render itself on web services. With embedded_worker on, the API visits its own /health/live every
    # 10 minutes so the free service does not fall asleep (which would also stop the embedded worker).
    render_external_url: str = ""


settings = Settings()
