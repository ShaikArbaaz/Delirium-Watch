# DeliriumWatch Lite

A web-based **postoperative delirium early-warning dashboard** that
brings patient records, physiological readings, risk indicators, and
device-based monitoring into one interface.

> **Important clinical disclaimer**
>
> DeliriumWatch Lite is a screening and demonstration aid, not a
> diagnostic system. The current `predictRisk()` implementation is a
> stand-in and has not been clinically validated. Do not use its risk
> score to make clinical decisions. Sensor estimates also require
> calibration and validation before any real-world use.

------------------------------------------------------------------------

## Table of Contents

1.  [Project Overview](#project-overview)
2.  [Features](#features)
3.  [System Architecture](#system-architecture)
4.  [Technology Stack](#technology-stack)
5.  [Repository Structure](#repository-structure)
6.  [Live Deployment](#live-deployment)
7.  [Configuration](#configuration)
8.  [Database and Data Persistence](#database-and-data-persistence)
9.  [Run Locally](#run-locally)
10. [User Accounts and Sign-In](#user-accounts-and-sign-in)
11. [Patient Records and PDF Reports](#patient-records-and-pdf-reports)
12. [Arduino Hardware Integration](#arduino-hardware-integration)
13. [Live Prediction Workflow](#live-prediction-workflow)
14. [Webcam-Based Blink-Rate
    Monitoring](#webcam-based-blink-rate-monitoring)
15. [Dashboard Appearance and
    Accessibility](#dashboard-appearance-and-accessibility)
16. [Troubleshooting](#troubleshooting)
17. [Limitations and Future Work](#limitations-and-future-work)
18. [Disclaimer](#disclaimer)

------------------------------------------------------------------------

## 1. Project Overview

DeliriumWatch Lite is designed to demonstrate how postoperative patient
observations and sensor readings can be brought together in a single
monitoring dashboard.

The application supports:

-   User registration and sign-in.
-   Patient record management.
-   Storage of patient readings and alert settings.
-   Display of live readings from an Arduino-connected sensor setup.
-   Webcam-based blink-rate estimation.
-   A dashboard that displays a risk score and associated indicators.
-   Downloadable patient reports in PDF format.

The application can be accessed through a web browser on a computer or
mobile device.

**Live application:**\
[Delirium-Watch](https://deliriumwatch-3i13.onrender.com)

------------------------------------------------------------------------

## 2. Features

### 2.1 User Accounts

-   Register an account and sign in from a supported browser.
-   Access the same account and server-stored records from multiple
    devices.
-   Store account passwords as hashes on the Flask server.
-   Use the optional **Remember me** setting to retain sign-in details
    in the current browser.

### 2.2 Patient Management

-   Add and manage patient records.
-   Select a saved patient for live monitoring.
-   Save readings associated with a patient.
-   Configure alert settings.

### 2.3 Monitoring Dashboard

-   View patient monitoring information.
-   Display sensor readings and risk indicators.
-   Show the factors associated with the displayed risk result.
-   View animated or still graph backgrounds, depending on the selected
    design setting.

### 2.4 PDF Patient Reports

Generate a PDF report for a saved patient. The report includes:

-   Patient details.
-   Latest readings.
-   Risk score and risk factors.
-   Surgery guidance displayed by the application.
-   Saved readings.

### 2.5 Arduino Sensor Integration

The firmware is designed to read data from the supported sensor modules
and send JSON readings over USB serial.

The documented readings are:

  Field      Description
  ---------- ----------------------------------------
  `hr`       Heart-rate reading
  `spo2`     Estimated peripheral oxygen saturation
  `temp`     Temperature reading
  `motion`   Motion reading

### 2.6 Webcam Blink-Rate Monitoring

-   Uses the laptop webcam to estimate blink rate.
-   Displays face/eye tracking feedback in the browser.
-   Makes the blink-rate estimate available to the risk-scoring
    interface.
-   Processes webcam video in the browser; the README implementation
    does not save or upload the video.

------------------------------------------------------------------------

## 3. System Architecture

The project has a browser-based frontend, a Flask backend, a database,
and an optional Arduino sensor connection.

``` text
                  User
                   |
                   v
            Web Browser
          (HTML, CSS, JS)
             /       \
            /         \
           v           v
   Flask Backend    Arduino Board
      (app.py)          |
           |            v
           |       Sensor Modules
           |            |
           |<--- USB Serial JSON
           |
           v
        Database
   (SQLite or PostgreSQL)
```

### Main components

  -----------------------------------------------------------------------
  Component                           Responsibility
  ----------------------------------- -----------------------------------
  `index.html`                        Main page shell and external
                                      scripts

  `css/styles.css`                    Application styling and visual
                                      themes

  `js/app.js`                         Frontend application logic,
                                      risk-score stand-in, serial
                                      connection, PDF report generation,
                                      and 3D scenes

  `js/config.js`                      Backend API address configuration

  `js/livegraph.js`                   Animated graph background

  `app.py`                            Flask server, account handling, and
                                      database-backed application API

  `firmware/`                         Arduino firmware for sensor
                                      readings

  Database                            Stores accounts and user-associated
                                      application data
  -----------------------------------------------------------------------

------------------------------------------------------------------------

## 4. Technology Stack

The project uses the following technologies and libraries, as documented
in the implementation.

  -----------------------------------------------------------------------
  Layer                               Technology
  ----------------------------------- -----------------------------------
  Frontend                            HTML, CSS, JavaScript

  Backend                             Python, Flask

  Database                            SQLite by default; PostgreSQL
                                      supported through `DATABASE_URL`

  Deployment                          Render

  Hardware interface                  Web Serial API

  Microcontroller firmware            Arduino

  Pulse and proximity sensor          SparkFun MAX3010x library

  Temperature sensor                  Adafruit MLX90614 library

  Motion sensor                       Adafruit MPU6050 library

  Face and eye tracking               MediaPipe Face Mesh

  3D visualization                    Three.js

  PDF generation                      jsPDF
  -----------------------------------------------------------------------

External browser libraries are loaded through CDNs. An internet
connection is therefore required for those resources.

------------------------------------------------------------------------

## 5. Repository Structure

The key files and directories are organized as follows:

``` text
DeliriumWatch-Lite/
│
├── app.py
├── requirements.txt
├── render.yaml
├── index.html
├── README.md
│
├── css/
│   └── styles.css
│
├── js/
│   ├── app.js
│   ├── config.js
│   └── livegraph.js
│
└── firmware/
    └── deliriumwatch_firmware/
        └── deliriumwatch_firmware.ino
```

### File responsibilities

-   **`app.py`** --- Flask backend and server-side account/data
    handling.
-   **`requirements.txt`** --- Python dependencies.
-   **`render.yaml`** --- Render deployment configuration.
-   **`index.html`** --- Frontend page shell and CDN script references.
-   **`css/styles.css`** --- Layout, styling, themes, and animation
    rules.
-   **`js/app.js`** --- Frontend features, including patient
    interactions, risk-score stand-in, Arduino connection, PDF
    generation, and 3D scenes.
-   **`js/config.js`** --- Sets the backend API base URL.
-   **`js/livegraph.js`** --- Draws the dashboard graph background.
-   **Arduino sketch** --- Reads the connected sensor modules and emits
    serial data.

------------------------------------------------------------------------

## 6. Live Deployment

The application is deployed on Render:

**https://deliriumwatch-3i13.onrender.com**

The repository can be deployed using Render Blueprint:

1.  Push the project files to the top level of a GitHub repository.
2.  Sign in to [Render](https://render.com).
3.  Select **New + → Blueprint**.
4.  Connect the GitHub repository containing the project.
5.  Review the detected configuration and deploy.
6.  Open the HTTPS URL generated by Render.

### Render free-plan considerations

On the Render free plan, the service may sleep when idle. The first
request after inactivity can take up to approximately one minute while
the service starts.

The default local SQLite database file is not persistent across all
free-service restarts, sleeps, or redeployments. Configure a persistent
database before relying on account and patient-data retention.

------------------------------------------------------------------------

## 7. Configuration

### 7.1 Frontend API URL

Open:

``` text
js/config.js
```

Set `API_BASE` to the deployed Flask server address:

``` javascript
const API_BASE = "https://deliriumwatch-3i13.onrender.com";
```

Use the actual deployed service URL if it differs.

This setting allows the frontend to send account and application data to
the backend when the frontend is hosted separately or opened from
another location.

### 7.2 Google Sign-In

The project includes an optional Google sign-in integration.

To configure it:

1.  Create or select a Google OAuth client in the Google Cloud Console.
2.  Configure the authorized origins and redirect settings required by
    the chosen Google sign-in flow.
3.  Set the `GOOGLE_CLIENT_ID` value in `js/app.js` as described by the
    implementation.
4.  Add `GOOGLE_CLIENT_ID` as an environment variable in the Render
    service.
5.  Redeploy and test sign-in using the deployed HTTPS site.

Do not publish private credentials or secrets in the repository.

------------------------------------------------------------------------

## 8. Database and Data Persistence

The Flask backend supports SQLite by default and PostgreSQL through the
`DATABASE_URL` environment variable.

### Why configure PostgreSQL?

A local SQLite file on an ephemeral Render filesystem can be lost when
the service restarts, sleeps, or is redeployed. A managed PostgreSQL
database provides persistent storage independent of the web service's
temporary filesystem.

### Configure PostgreSQL

1.  Create a PostgreSQL database using a provider such as
    [Neon](https://neon.tech) or [Supabase](https://supabase.com).

2.  Copy the database connection string. It should use the PostgreSQL
    connection-string format.

3.  Open the Render dashboard.

4.  Select the DeliriumWatch service.

5.  Open **Environment**.

6.  Add an environment variable:

      Key              Value
      ---------------- -----------------------------------
      `DATABASE_URL`   Your PostgreSQL connection string

7.  Save the environment variable and allow Render to redeploy.

8.  Register an account again if the previous account existed only in
    the ephemeral SQLite database.

9.  Check the backend health endpoint:

``` text
https://deliriumwatch-3i13.onrender.com/api/health
```

The expected persistent-database status is:

``` text
postgres (permanent)
```

Do not commit the database connection string to GitHub. Keep it in the
hosting provider's environment-variable settings.

------------------------------------------------------------------------

## 9. Run Locally

### Prerequisites

-   Python 3.10 or later.
-   pip.
-   A modern browser such as Google Chrome or Microsoft Edge.
-   Internet access for the external browser libraries.

### Installation

1.  Clone the repository:

``` bash
git clone https://github.com/ShaikArbaaz/Delirium-Watch.git
```

2.  Move into the project directory:

``` bash
cd DeliriumWatch-Lite
```

3.  Install the Python dependencies:

``` bash
pip install -r requirements.txt
```

4.  Start the Flask server:

``` bash
python app.py
```

5.  Open the application:

``` text
http://127.0.0.1:5000
```

The exact local startup behavior depends on the Flask configuration in
`app.py`.

### HTTPS requirement

The Web Serial API and Google sign-in require a secure context. Use the
deployed HTTPS application or an appropriate secure local development
setup when testing these features. Browsers generally treat `localhost`
as a secure context.

------------------------------------------------------------------------

## 10. User Accounts and Sign-In

### Server-backed accounts

When the Flask backend is reachable, accounts and user-associated data
are stored through the server and database.

This supports signing in from multiple devices and retrieving the same
server-stored records.

### Browser-only fallback

If the server is unreachable, the application may fall back to
browser-only accounts and display a notice.

Browser-only accounts remain on that device and are not shared with
other devices.

### Remember me

When **Remember me** is selected:

-   The browser retains the sign-in details used to fill the form next
    time.
-   The user remains signed in across page reloads until logging out.

**Security note:** The current README implementation states that the
browser-only Remember me flow stores the email and password in local
storage in plain text. Use it only on a device you control. This
behavior should be replaced with a safer session/token-based approach
before production use.

### Demo account

The original project configuration documents the following demo
credentials:

``` text
Email:    demo@example.com
Password: demo123
```

If the demo account is not present in the current database, register a
new account through the application.

------------------------------------------------------------------------

## 11. Patient Records and PDF Reports

To download a patient report:

1.  Sign in.
2.  Open **Patients**.
3.  Select a saved patient.
4.  Click **Download report (PDF)**.
5.  Save the generated report.

The PDF includes patient information, latest readings, risk score,
associated factors, surgery guidance, and saved readings.

PDF generation uses jsPDF loaded from jsDelivr, so an internet
connection is required for the CDN resource.

------------------------------------------------------------------------

## 12. Arduino Hardware Integration

### 12.1 Supported sensor modules

Install the following libraries through the Arduino IDE Library Manager:

1.  **SparkFun MAX3010x Pulse and Proximity Sensor Library**
2.  **Adafruit MLX90614 Library**
3.  **Adafruit MPU6050**

The MPU6050 installation also requires the Adafruit Unified Sensor
dependency.

### 12.2 Upload the firmware

1.  Open the Arduino IDE.
2.  Open:

``` text
firmware/deliriumwatch_firmware/deliriumwatch_firmware.ino
```

3.  Select the correct Arduino board.
4.  Select the connected USB port.
5.  Upload the firmware.

### 12.3 Verify serial output

Open the Arduino Serial Monitor and set the baud rate to:

``` text
115200
```

The firmware should report sensor availability, followed by JSON
readings.

Example sensor-status message:

``` text
# sensors pulse=1 temp=1 motion=1
```

Example JSON reading:

``` json
{
  "hr": 72,
  "spo2": 98,
  "temp": 36.8,
  "motion": 0.12
}
```

The values above are illustrative examples, not clinical reference
values.

### 12.4 Connect the Arduino in the browser

1.  Open the deployed application using HTTPS in Chrome or Edge.
2.  Sign in.
3.  Open **Live prediction**.
4.  Select the patient to monitor.
5.  Click **Connect Arduino**.
6.  Select the Arduino's USB serial port in the browser permission
    dialog.

The dashboard should begin receiving readings when the serial connection
is working.

### 12.5 Serial-port troubleshooting

If the application displays **Failed to open serial port**:

-   Close the Arduino IDE Serial Monitor and Serial Plotter.
-   Close other browser tabs or applications using the board.
-   Select the USB serial port rather than a Bluetooth COM port.
-   Use **Show all ports** if the expected port is not listed.
-   Check that the cable supports data transfer, not just charging.
-   Unplug and reconnect the board.
-   Install the appropriate CH340 or CP210x driver if Windows does not
    recognize the device.

**Important:** Only one application can use a serial port at a time.
Close the Arduino Serial Monitor before connecting through the browser.

------------------------------------------------------------------------

## 13. Live Prediction Workflow

The documented live-monitoring workflow is:

1.  Select a patient.
2.  Connect the Arduino through the browser's serial-port interface.
3.  Receive sensor readings from the firmware.
4.  Optionally start webcam blink-rate monitoring.
5.  Display the available readings and the risk score in the dashboard.

The current risk calculation is implemented in `predictRisk()` in
`js/app.js`.

Its documented return structure is:

``` javascript
{
  score,
  level,
  missing,
  absent,
  flags
}
```

The risk calculation is currently a **stand-in**, not a validated
machine-learning model. It must not be represented as a clinically
validated delirium predictor.

### Missing sensor readings

The application documentation specifies that if a finger is not placed
on the pulse sensor, heart rate and SpO2 are omitted and the interface
indicates low confidence rather than presenting those readings as
available.

------------------------------------------------------------------------

## 14. Webcam-Based Blink-Rate Monitoring

Blink rate is measured using the laptop webcam, independently of the
Arduino.

### Start monitoring

1.  Open **Live prediction**.
2.  Find the **Webcam blink rate** card.
3.  Click **Start camera**.
4.  Allow camera access in the browser.
5.  Face the camera in a well-lit environment.
6.  Check the eye-tracking indicators in the preview.

After approximately 15 seconds, the application begins displaying the
estimated blink rate.

### Stop monitoring

Click **Stop camera** to stop webcam monitoring. The camera also stops
when the user logs out.

### Technical notes

-   Face tracking uses MediaPipe Face Mesh loaded from jsDelivr.
-   Webcam processing occurs in the browser.
-   The documented implementation does not save or upload webcam video.
-   An HTTPS or localhost secure context is required.
-   An internet connection is required to load the MediaPipe library.
-   If the camera is off, the application uses the other available
    readings and indicates that blink rate is not connected.

The blink-rate output is an estimate and should not be treated as a
validated clinical measurement.

------------------------------------------------------------------------

## 15. Dashboard Appearance and Accessibility

### Design themes

The application includes 18 visual designs:

**Light designs**

-   Navy and white (default)
-   Clinical light
-   Sky light
-   Fresh mint
-   Lavender light
-   Warm sand
-   Paper

**Dark designs**

-   Ward night
-   Ocean pulse
-   Aurora
-   Sunrise
-   Rose quartz
-   Deep forest
-   Midnight gold
-   Slate blue
-   Teal night
-   Graphite focus
-   OLED black

### Change the design

1.  Click the round **Designs** button at the bottom-right of a page.
2.  Select a design.
3.  The selection is remembered in the current browser.

### Animated / Still background

The **Animated / Still** option controls the dashboard background
animations.

-   **Animated:** Enables the graph and visual animations.
-   **Still:** Disables movement while retaining the selected design's
    colors.

The application defaults to Still when the operating system requests
reduced motion. The preference is remembered in the browser.

### Animated graph background

The Dashboard, Patients, and Live prediction pages use a graph
background containing visual elements such as an ECG trace, wave, risk
trend, and bars.

The graph is implemented in:

``` text
js/livegraph.js
```

Its appearance follows the selected theme.

------------------------------------------------------------------------

## 16. Troubleshooting

  -----------------------------------------------------------------------
  Problem                             Possible cause and action
  ----------------------------------- -----------------------------------
  First page load is slow             The Render free service may be
                                      waking from inactivity. Wait for
                                      the service to start.

  Account cannot be found             Confirm that the account was
                                      registered on the current backend.
                                      If the database was ephemeral,
                                      configure PostgreSQL and register
                                      again.

  Password is rejected                Check the email address and
                                      password used during registration.

  Browser is not saving data          Check browser privacy settings and
                                      local-storage permissions. Try
                                      Chrome or Edge on a device you
                                      control.

  Arduino port cannot be opened       Close the Serial Monitor and other
                                      applications using the port.
                                      Reconnect the board and select its
                                      USB port.

  Arduino port is missing             Check the USB data cable, drivers,
                                      board connection, and browser
                                      permissions.

  Webcam does not start               Check browser camera permission and
                                      use HTTPS or localhost.

  Blink rate is unavailable           Ensure the camera is running, the
                                      face is visible, and lighting is
                                      adequate.

  External libraries do not load      Check the internet connection and
                                      access to the relevant CDN
                                      resources.

  Google sign-in does not work        Verify the OAuth client ID,
                                      authorized origins, and Render
                                      environment variable.

  Health endpoint does not show       Check `DATABASE_URL` in Render and
  PostgreSQL                          confirm that the deployment
                                      completed.
  -----------------------------------------------------------------------

------------------------------------------------------------------------

## 17. Limitations and Future Work

The following items should be considered before extending the
application or using it beyond demonstration purposes.

### Current documented limitations

1.  **Risk model:** `predictRisk()` is a stand-in and is not clinically
    validated.
2.  **SpO2 calibration:** The firmware's SpO2 value is a standard
    estimate and is not calibrated. Compare it with a reference oximeter
    before any real use.
3.  **Blink-rate estimation:** Webcam-based blink rate is an estimate
    and depends on camera quality, lighting, and face visibility.
4.  **Database persistence:** The default SQLite file on an ephemeral
    Render filesystem may be lost. Configure PostgreSQL or another
    persistent storage solution.
5.  **Browser-only account fallback:** Browser-only accounts do not
    synchronize across devices.
6.  **Remember me storage:** The documented browser-only flow stores
    credentials in local storage in plain text.
7.  **External dependencies:** Several frontend libraries are loaded
    through CDNs and require internet access.
8.  **Hardware/browser support:** Arduino serial integration depends on
    a compatible browser, secure context, device permissions, and an
    available USB serial port.

### Potential future work

-   Replace the risk-score stand-in with a properly developed and
    independently evaluated model.
-   Establish a documented data-collection and validation protocol.
-   Calibrate and validate sensor readings against appropriate reference
    instruments.
-   Improve authentication and session management.
-   Remove plain-text credential storage from browser local storage.
-   Add monitoring, error logging, and database backup procedures.
-   Test the application across supported browsers and hardware
    configurations.
-   Conduct appropriate clinical, privacy, security, and usability
    reviews before any real-world deployment.

These are proposed improvements, not features claimed to be implemented.

------------------------------------------------------------------------

## 18. Disclaimer

DeliriumWatch Lite is a software development and monitoring
demonstration project. It is not a medical device and is not intended to
diagnose, treat, prevent, or predict a medical condition for clinical
decision-making.

The displayed risk score, sensor readings, blink-rate estimates, and
guidance must not replace assessment by qualified healthcare
professionals. The current risk calculation is not clinically validated.
Do not use the application as the sole basis for patient care decisions.

Any research or clinical deployment would require appropriate model
validation, sensor calibration, privacy and security safeguards,
institutional approvals, and review by qualified clinical professionals.

------------------------------------------------------------------------

## Maintainer Notes

When updating this README, keep the documentation aligned with the
actual implementation. In particular, distinguish implemented
functionality from planned work, and do not describe the risk-scoring
stand-in as a trained or clinically validated model.
