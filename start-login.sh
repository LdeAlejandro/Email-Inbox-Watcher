#!/bin/bash
set -e

apt-get update
apt-get install -y xvfb x11vnc fluxbox novnc websockify

rm -f /app/proton-session/Singleton*

npm install

Xvfb :99 -screen 0 1280x720x24 > /tmp/xvfb.log 2>&1 &
sleep 3

export DISPLAY=:99

fluxbox > /tmp/fluxbox.log 2>&1 &
sleep 1

x11vnc -display :99 -nopw -forever -shared -listen 0.0.0.0 -xkb > /tmp/x11vnc.log 2>&1 &
sleep 1

websockify --web=/usr/share/novnc/ 0.0.0.0:6080 localhost:5900 > /tmp/websockify.log 2>&1 &
sleep 2

echo "noVNC: http://localhost:6080/vnc.html"
echo "DISPLAY=$DISPLAY"

node login.js
