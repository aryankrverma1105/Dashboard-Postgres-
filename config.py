"""
config.py

Loads all application configuration from the .env file.
"""

import os
from pathlib import Path
from dotenv import load_dotenv

# --------------------------------------------------
# Load .env
# --------------------------------------------------

BASE_DIR = Path(__file__).resolve().parent
ENV_PATH = BASE_DIR / ".env"
load_dotenv(ENV_PATH)

# --------------------------------------------------
# Database Configuration
# --------------------------------------------------

DB_CONFIG = {
    "host": os.getenv("DB_HOST"),
    "database": os.getenv("DB_NAME"),
    "user": os.getenv("DB_USER"),
    "password": os.getenv("DB_PASSWORD"),
    "port": int(os.getenv("DB_PORT", 5432)),
}

# --------------------------------------------------
# MQTT Configuration
# (Not required for dashboard now,
# but kept for future use.)
# --------------------------------------------------

MQTT_CONFIG = {
    "host": os.getenv("MQTT_HOST"),
    "port": int(os.getenv("MQTT_PORT", 1883)),
    "username": os.getenv("MQTT_USERNAME"),
    "password": os.getenv("MQTT_PASSWORD"),
    "topic": os.getenv("MQTT_TOPIC"),
}

# --------------------------------------------------
# Dashboard Configuration
# --------------------------------------------------

APP_NAME = os.getenv(
    "APP_NAME",
    "AquaSense Flood Monitoring Dashboard"
)

COMPANY_NAME = os.getenv(
    "COMPANY_NAME",
    "Sologix Energy"
)

REFRESH_INTERVAL = int(
    os.getenv("REFRESH_INTERVAL", 5)
)

APP_VERSION = os.getenv(
    "APP_VERSION",
    "1.0.0"
)

SERVER_IP = os.getenv("SERVER_IP")