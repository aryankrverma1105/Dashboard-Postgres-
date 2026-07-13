import streamlit as st
import pandas as pd
import plotly.express as px
from streamlit_autorefresh import st_autorefresh
from datetime import datetime

from database import (
    total_devices,
    online_devices,
    faulty_devices,
    get_latest_sensor_data,
    get_latest_sensor_health,
    get_all_sensor_data,
    get_all_sensor_health
)

from config import (
    APP_NAME,
    COMPANY_NAME,
    REFRESH_INTERVAL
)

# ---------------------------------------------------
# PAGE CONFIG
# ---------------------------------------------------

st.set_page_config(
    page_title="Sologix Flood Dashboard",
    page_icon="🌊",
    layout="wide",
    initial_sidebar_state="collapsed"
)

# ---------------------------------------------------
# AUTO REFRESH
# ---------------------------------------------------

st_autorefresh(
    interval=REFRESH_INTERVAL * 1000,
    key="dashboard_refresh"
)

# ---------------------------------------------------
# CUSTOM CSS
# ---------------------------------------------------

st.markdown("""
<style>

#MainMenu{
visibility:hidden;
}

footer{
visibility:hidden;
}

header{
visibility:hidden;
}

.block-container{
padding-top:1.2rem;
padding-bottom:2rem;
max-width:95%;
}

html, body, [class*="css"]{
background:#F8FAFC;
font-family:Inter,sans-serif;
}

.card{
background:white;
padding:20px;
border-radius:14px;
border:1px solid #E5E7EB;
box-shadow:0 2px 10px rgba(0,0,0,.04);
}

.card-title{
color:#6B7280;
font-size:14px;
}

.card-value{
font-size:34px;
font-weight:700;
color:#111827;
}

.header{
background:white;
padding:25px;
border-radius:16px;
border:1px solid #E5E7EB;
box-shadow:0 2px 12px rgba(0,0,0,.05);
margin-bottom:20px;
}

.title{
font-size:34px;
font-weight:700;
color:#111827;
}

.subtitle{
font-size:15px;
color:#6B7280;
}

.live{
background:#DCFCE7;
color:#15803D;
padding:8px 18px;
border-radius:50px;
font-weight:600;
text-align:center;
border:1px solid #BBF7D0;
}

.section-title{
font-size:24px;
font-weight:700;
margin-top:30px;
margin-bottom:15px;
color:#111827;
}

</style>
""", unsafe_allow_html=True)

# ---------------------------------------------------
# LOAD DATA
# ---------------------------------------------------

try:

    sensor_df = get_latest_sensor_data()

    health_df = get_latest_sensor_health()

    total = total_devices()

    online = online_devices()

    faulty = faulty_devices()

except Exception as e:

    st.error(e)

    st.stop()

# ---------------------------------------------------
# HEADER
# ---------------------------------------------------

left,right = st.columns([8,2])

with left:

    st.markdown("""
<div class="header">

<div class="title">

🌊 Sologix Flood Dashboard

</div>

<div class="subtitle">

Live Monitoring Dashboard

</div>

</div>
""",unsafe_allow_html=True)

with right:

    st.markdown("<br>",unsafe_allow_html=True)

    st.markdown(
        """
<div class="live">

🟢 LIVE

</div>
""",
unsafe_allow_html=True)

# ---------------------------------------------------
# KPI CARDS
# ---------------------------------------------------

c1,c2,c3,c4 = st.columns(4)

with c1:

    st.markdown(f"""
<div class="card">

<div class="card-title">

Devices

</div>

<div class="card-value">

{total}

</div>

</div>
""",unsafe_allow_html=True)

with c2:

    st.markdown(f"""
<div class="card">

<div class="card-title">

Online

</div>

<div class="card-value">

{online}

</div>

</div>
""",unsafe_allow_html=True)

with c3:

    st.markdown(f"""
<div class="card">

<div class="card-title">

Faulty

</div>

<div class="card-value">

{faulty}

</div>

</div>
""",unsafe_allow_html=True)

with c4:

    last_update = sensor_df["timestamp"].max()

    st.markdown(f"""
<div class="card">

<div class="card-title">

Last Update

</div>

<div class="card-value" style="font-size:24px">

{last_update.strftime("%H:%M:%S")}

</div>

</div>
""",unsafe_allow_html=True)

st.markdown("<br>",unsafe_allow_html=True)

# ============================================================
# LIVE DEVICE STATUS
# ============================================================

st.markdown(
    """
<div class="section-title">
📡 Live Device Status
</div>
""",
    unsafe_allow_html=True,
)

# -----------------------------------------------------------
# Merge Latest Sensor + Health
# -----------------------------------------------------------

live_df = pd.merge(
    sensor_df,
    health_df,
    on="id",
    how="left",
    suffixes=("_sensor", "_health"),
)

# -----------------------------------------------------------
# Use Sensor Timestamp
# -----------------------------------------------------------

if "timestamp_sensor" in live_df.columns:
    live_df.rename(
        columns={"timestamp_sensor": "timestamp"},
        inplace=True,
    )

# -----------------------------------------------------------
# Status Calculation
# -----------------------------------------------------------

def get_status(distance):

    if pd.isna(distance):
        return "Unknown"

    if distance >= 1500:
        return "Safe"

    elif distance >= 700:
        return "Warning"

    return "Danger"


live_df["Status"] = live_df["distance"].apply(get_status)

# -----------------------------------------------------------
# Search
# -----------------------------------------------------------

search = st.text_input(
    "🔍 Search Device",
    placeholder="Example : flood_unit_12"
)

if search:

    live_df = live_df[
        live_df["id"].str.contains(
            search,
            case=False,
            na=False
        )
    ]

# -----------------------------------------------------------
# Status Colors
# -----------------------------------------------------------

def color_status(value):

    if value == "Safe":
        return "background-color:#DCFCE7;color:#15803D;font-weight:bold;"

    if value == "Warning":
        return "background-color:#FEF3C7;color:#B45309;font-weight:bold;"

    if value == "Danger":
        return "background-color:#FEE2E2;color:#B91C1C;font-weight:bold;"

    return ""


# -----------------------------------------------------------
# Table
# -----------------------------------------------------------

table = live_df[
    [
        "id",
        "distance",
        "Status",
        "battery",
        "rssi",
        "signal_strength",
        "sensor_health",
        "timestamp",
    ]
].copy()

table.columns = [
    "Device",
    "Distance (cm)",
    "Status",
    "Battery (V)",
    "RSSI",
    "Signal",
    "Health",
    "Updated",
]

table["Updated"] = pd.to_datetime(
    table["Updated"]
).dt.strftime("%d-%m-%Y %H:%M:%S")

styled = table.style.map(
    color_status,
    subset=["Status"]
)

st.dataframe(
    styled,
    hide_index=True,
    width="stretch",
)

# -----------------------------------------------------------
# Device Summary
# -----------------------------------------------------------

st.markdown("<br>", unsafe_allow_html=True)

col1, col2, col3 = st.columns(3)

safe = (table["Status"] == "Safe").sum()
warning = (table["Status"] == "Warning").sum()
danger = (table["Status"] == "Danger").sum()

with col1:

    st.success(f"🟢 Safe Devices : {safe}")

with col2:

    st.warning(f"🟠 Warning Devices : {warning}")

with col3:

    st.error(f"🔴 Danger Devices : {danger}")

st.markdown("<br>", unsafe_allow_html=True)

# ============================================================
# LATEST DEVICE HEALTH
# ============================================================

st.markdown(
    """
<div class="section-title">
❤️ Latest Device Health
</div>
""",
    unsafe_allow_html=True,
)

health_table = health_df.copy()

health_table = health_table[
    [
        "id",
        "sensor_health",
        "battery",
        "rssi",
        "signal_strength",
        "solar_voltage",
        "solar_current",
        "solar_power",
        "timestamp",
    ]
]

health_table.columns = [
    "Device",
    "Health",
    "Battery (V)",
    "RSSI",
    "Signal",
    "Solar Voltage",
    "Solar Current",
    "Solar Power",
    "Updated",
]

health_table["Updated"] = pd.to_datetime(
    health_table["Updated"]
).dt.strftime("%d-%m-%Y %H:%M:%S")

st.dataframe(
    health_table,
    hide_index=True,
    width="stretch",
)

st.markdown("<br>", unsafe_allow_html=True)

# ============================================================
# ANALYTICS
# ============================================================

st.markdown(
    """
<div class="section-title">
📈 Analytics
</div>
""",
    unsafe_allow_html=True,
)

sensor_history = get_all_sensor_data()
health_history = get_all_sensor_health()

sensor_history["timestamp"] = pd.to_datetime(sensor_history["timestamp"])
health_history["timestamp"] = pd.to_datetime(health_history["timestamp"])

# ------------------------------------------------------------
# Device Filter
# ------------------------------------------------------------

devices = sorted(sensor_history["id"].unique())

selected_device = st.selectbox(
    "Select Device",
    devices,
)

sensor_chart = sensor_history[
    sensor_history["id"] == selected_device
]

health_chart = health_history[
    health_history["id"] == selected_device
]

# ------------------------------------------------------------
# Chart Theme
# ------------------------------------------------------------

chart_layout = dict(
    template="plotly_white",
    paper_bgcolor="white",
    plot_bgcolor="white",
    height=360,
    margin=dict(l=10, r=10, t=40, b=10),
)

# ============================================================
# ROW 1
# ============================================================

col1, col2 = st.columns(2)

# ------------------------------------------------------------
# Distance Trend
# ------------------------------------------------------------

with col1:

    st.markdown("### 📏 Distance Trend")

    fig = px.line(
        sensor_chart,
        x="timestamp",
        y="distance",
        markers=True,
    )

    fig.update_traces(
        line=dict(width=3),
        marker=dict(size=6),
    )

    fig.update_layout(**chart_layout)

    fig.update_xaxes(title=None)
    fig.update_yaxes(title="Distance (cm)")

    st.plotly_chart(
        fig,
        width="stretch",
    )

# ------------------------------------------------------------
# Battery Trend
# ------------------------------------------------------------

with col2:

    st.markdown("### 🔋 Battery Trend")

    fig = px.line(
        health_chart,
        x="timestamp",
        y="battery",
        markers=True,
    )

    fig.update_traces(
        line=dict(width=3),
        marker=dict(size=6),
    )

    fig.update_layout(**chart_layout)

    fig.update_xaxes(title=None)
    fig.update_yaxes(title="Battery (V)")

    st.plotly_chart(
        fig,
        width="stretch",
    )

# ============================================================
# ROW 2
# ============================================================

col3, col4 = st.columns(2)

# ------------------------------------------------------------
# RSSI Trend
# ------------------------------------------------------------

with col3:

    st.markdown("### 📶 RSSI Trend")

    fig = px.line(
        health_chart,
        x="timestamp",
        y="rssi",
        markers=True,
    )

    fig.update_traces(
        line=dict(width=3),
        marker=dict(size=6),
    )

    fig.update_layout(**chart_layout)

    fig.update_xaxes(title=None)
    fig.update_yaxes(title="RSSI")

    st.plotly_chart(
        fig,
        width="stretch",
    )

# ------------------------------------------------------------
# Signal Strength
# ------------------------------------------------------------

with col4:

    st.markdown("### 📡 Signal Strength")

    fig = px.line(
        health_chart,
        x="timestamp",
        y="signal_strength",
        markers=True,
    )

    fig.update_traces(
        line=dict(width=3),
        marker=dict(size=6),
    )

    fig.update_layout(**chart_layout)

    fig.update_xaxes(title=None)
    fig.update_yaxes(title="Signal")

    st.plotly_chart(
        fig,
        width="stretch",
    )

# ============================================================
# QUICK METRICS
# ============================================================

st.markdown("<br>", unsafe_allow_html=True)

m1, m2, m3 = st.columns(3)

latest_health = health_chart.iloc[0] if not health_chart.empty else None

if latest_health is not None:

    with m1:
        st.metric(
            "Battery",
            f"{latest_health['battery']} V"
        )

    with m2:
        st.metric(
            "RSSI",
            latest_health["rssi"]
        )

    with m3:
        st.metric(
            "Signal",
            latest_health["signal_strength"]
        )

st.markdown("<br>", unsafe_allow_html=True)

# ============================================================
# DASHBOARD SUMMARY
# ============================================================

st.markdown("---")

st.markdown(
    """
<div class="section-title">
📋 Dashboard Summary
</div>
""",
    unsafe_allow_html=True,
)

left, right = st.columns([2, 1])

with left:

    st.info(
        f"""
**Application:** {APP_NAME}

**Company:** {COMPANY_NAME}

**Auto Refresh:** Every {REFRESH_INTERVAL} Seconds

**Total Devices:** {total}

**Online Devices:** {online}

**Faulty Devices:** {faulty}
"""
    )

with right:

    st.success("🟢 PostgreSQL Connected")

    st.write("")

    st.metric(
        "Last Refresh",
        datetime.now().strftime("%H:%M:%S")
    )

# ============================================================
# QUICK STATISTICS
# ============================================================

st.markdown("---")

col1, col2, col3 = st.columns(3)

with col1:

    st.metric(
        "Average Battery",
        f"{health_history['battery'].mean():.2f} V"
    )

with col2:

    st.metric(
        "Average RSSI",
        f"{health_history['rssi'].mean():.0f}"
    )

with col3:

    st.metric(
        "Average Distance",
        f"{sensor_history['distance'].mean():.0f} cm"
    )

# ============================================================
# FOOTER
# ============================================================

st.markdown("<br>", unsafe_allow_html=True)

st.markdown("---")

footer_left, footer_center, footer_right = st.columns([3, 3, 2])

with footer_left:

    st.caption("🌊 Sologix Flood Dashboard")

with footer_center:

    st.caption("© 2026 Sologix Energy")

with footer_right:

    st.caption("Version 1.0.0")

st.markdown(
    """
<div style="text-align:center;
padding:10px;
color:#6B7280;
font-size:13px;">

Developed for real-time flood monitoring using
EMQX • PostgreSQL • Streamlit

</div>
""",
unsafe_allow_html=True,
)