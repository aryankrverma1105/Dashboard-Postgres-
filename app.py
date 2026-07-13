import streamlit as st
from streamlit_autorefresh import st_autorefresh
import plotly.express as px
import pandas as pd
from database import *
from config import *

# -------------------------------------------------------
# Page Config
# -------------------------------------------------------

st.set_page_config(
    page_title="AquaSense Flood Monitoring",
    page_icon="🌊",
    layout="wide"
)

# -------------------------------------------------------
# Auto Refresh
# -------------------------------------------------------

st_autorefresh(
    interval=REFRESH_INTERVAL * 1000,
    key="refresh"
)

# -------------------------------------------------------
# CSS (Light Theme)
# -------------------------------------------------------

st.markdown("""
<style>

/* Overall app background */
.stApp{
    background-color:#F5F7FA;
}

.block-container{
    padding-top:1.5rem;
    padding-bottom:2rem;
}

/* Section headers */
h1, h2, h3 {
    color:#1A2433 !important;
}

hr{
    margin:1.2rem 0 !important;
}

/* Metric cards */
.metric-card{
    background:#FFFFFF;
    padding:20px;
    border-radius:15px;
    border:1px solid #E3E8EF;
    box-shadow:0 2px 6px rgba(16,24,40,0.05);
    text-align:center;
}

.metric-title{
    color:#5A6472;
    font-size:15px;
}

.metric-value{
    font-size:40px;
    color:#2E7D32;
    font-weight:bold;
}

/* Native st.metric styling */
div[data-testid="stMetric"]{
    background:#FFFFFF;
    padding:16px 12px;
    border-radius:14px;
    border:1px solid #E3E8EF;
    box-shadow:0 2px 6px rgba(16,24,40,0.05);
}

div[data-testid="stMetricLabel"]{
    color:#5A6472 !important;
}

div[data-testid="stMetricValue"]{
    color:#1A2433 !important;
}

/* Containers (device overview cards) */
div[data-testid="stVerticalBlockBorderWrapper"]{
    background:#FFFFFF;
    border-radius:14px;
    border:1px solid #E3E8EF;
    box-shadow:0 2px 6px rgba(16,24,40,0.05);
}

/* Dataframes */
div[data-testid="stDataFrame"]{
    border-radius:12px;
    overflow:hidden;
    border:1px solid #E3E8EF;
}

/* Progress bar */
div[data-testid="stProgress"] > div > div{
    background-color:#2E7D32;
}

/* Selectbox */
div[data-baseweb="select"] > div{
    border-radius:10px;
}

/* Captions */
.stCaption, [data-testid="stCaptionContainer"]{
    color:#8A93A3 !important;
}

</style>
""",unsafe_allow_html=True)

# -------------------------------------------------------
# Header
# -------------------------------------------------------

left,right = st.columns([8,2])

with left:

    st.title("🌊 AquaSense Flood Monitoring Dashboard")

    st.caption("Sologix Energy")

with right:

    st.success("🟢 LIVE")

st.divider()

# -------------------------------------------------------
# Load Data
# -------------------------------------------------------

sensor = get_latest_sensor_data()

health = get_latest_sensor_health()

# -------------------------------------------------------
# KPIs
# -------------------------------------------------------

total = total_devices()

online = online_devices()

faulty = faulty_devices()

last_update = sensor["timestamp"].max()

c1,c2,c3,c4 = st.columns(4)

c1.metric(
    "📟 Total Devices",
    total
)

c2.metric(
    "🟢 Online",
    online
)

c3.metric(
    "🔴 Faulty",
    faulty
)

c4.metric(
    "⏱ Last Update",
    str(last_update)[11:19]
)

st.divider()

# ============================================================
# LIVE SENSOR DATA
# ============================================================

st.subheader("📡 Live Sensor Data")

sensor_display = sensor.copy()

def get_status(distance):

    if distance >= 1500:
        return "🟢 Safe"

    elif distance >= 700:
        return "🟠 Warning"

    else:
        return "🔴 Danger"

sensor_display["Status"] = sensor_display["distance"].apply(get_status)

sensor_display = sensor_display.rename(columns={
    "id":"Device",
    "distance":"Distance (cm)",
    "timestamp":"Last Updated"
})

st.dataframe(
    sensor_display,
    width="stretch",
    hide_index=True
)

st.divider()

# ============================================================
# DEVICE HEALTH
# ============================================================

st.subheader("❤️ Device Health")

health_display = health.copy()

health_display = health_display.rename(columns={
    "id":"Device",
    "sensor_health":"Health",
    "battery":"Battery (V)",
    "signal_strength":"Signal",
    "rssi":"RSSI",
    "solar_voltage":"Solar Voltage",
    "solar_current":"Solar Current",
    "solar_power":"Solar Power",
    "timestamp":"Last Updated"
})

st.dataframe(
    health_display,
    width="stretch",
    hide_index=True
)

st.divider()

# ============================================================
# QUICK DEVICE OVERVIEW
# ============================================================

st.subheader("📟 Device Overview")

for _, row in health.iterrows():

    with st.container(border=True):

        c1,c2,c3,c4 = st.columns(4)

        c1.metric(
            "Device",
            row["id"]
        )

        c2.metric(
            "Battery",
            f'{row["battery"]:.2f} V'
        )

        c3.metric(
            "RSSI",
            row["rssi"]
        )

        c4.metric(
            "Signal",
            row["signal_strength"]
        )

        st.progress(
            min(row["battery"]/7,1.0)
        )

        st.caption(
            f'Health : {row["sensor_health"]}'
        )

st.divider()
# ============================================================
# ANALYTICS
# ============================================================

st.subheader("📊 Analytics")

sensor_history = get_all_sensor_data()
health_history = get_all_sensor_health()

sensor_history["timestamp"] = pd.to_datetime(sensor_history["timestamp"])
health_history["timestamp"] = pd.to_datetime(health_history["timestamp"])

device_list = sorted(sensor_history["id"].unique())

selected_device = st.selectbox(
    "Select Device",
    device_list
)

sensor_chart = sensor_history[
    sensor_history["id"] == selected_device
]

health_chart = health_history[
    health_history["id"] == selected_device
]

col1, col2 = st.columns(2)

# -----------------------------------------------------------
# Distance
# -----------------------------------------------------------

with col1:

    st.subheader("📏 Distance")

    fig = px.line(
        sensor_chart,
        x="timestamp",
        y="distance",
        markers=True
    )

    fig.update_traces(line_color="#1976D2")

    fig.update_layout(
        height=350,
        template="plotly_white",
        plot_bgcolor="#FFFFFF",
        paper_bgcolor="#FFFFFF",
        margin=dict(l=10,r=10,t=30,b=10)
    )

    st.plotly_chart(
        fig,
        width="stretch"
    )

# -----------------------------------------------------------
# Battery
# -----------------------------------------------------------

with col2:

    st.subheader("🔋 Battery")

    fig = px.line(
        health_chart,
        x="timestamp",
        y="battery",
        markers=True
    )

    fig.update_traces(line_color="#2E7D32")

    fig.update_layout(
        height=350,
        template="plotly_white",
        plot_bgcolor="#FFFFFF",
        paper_bgcolor="#FFFFFF",
        margin=dict(l=10,r=10,t=30,b=10)
    )

    st.plotly_chart(
        fig,
        width="stretch"
    )

# -----------------------------------------------------------
# RSSI
# -----------------------------------------------------------

col3, col4 = st.columns(2)

with col3:

    st.subheader("📶 RSSI")

    fig = px.line(
        health_chart,
        x="timestamp",
        y="rssi",
        markers=True
    )

    fig.update_traces(line_color="#F57C00")

    fig.update_layout(
        height=350,
        template="plotly_white",
        plot_bgcolor="#FFFFFF",
        paper_bgcolor="#FFFFFF",
        margin=dict(l=10,r=10,t=30,b=10)
    )

    st.plotly_chart(
        fig,
        width="stretch"
    )

# -----------------------------------------------------------
# Signal Strength
# -----------------------------------------------------------

with col4:

    st.subheader("📡 Signal Strength")

    fig = px.line(
        health_chart,
        x="timestamp",
        y="signal_strength",
        markers=True
    )

    fig.update_traces(line_color="#8E24AA")

    fig.update_layout(
        height=350,
        template="plotly_white",
        plot_bgcolor="#FFFFFF",
        paper_bgcolor="#FFFFFF",
        margin=dict(l=10,r=10,t=30,b=10)
    )

    st.plotly_chart(
        fig,
        width="stretch"
    )

st.divider()

# ============================================================
# FOOTER
# ============================================================

left, right = st.columns([8,2])

with left:

    st.caption(
        "© 2026 Sologix Energy | AquaSense Flood Monitoring Dashboard"
    )

with right:

    st.success("Database Connected ✅")