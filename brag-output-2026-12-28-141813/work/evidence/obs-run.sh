export HOME=/home/claude/work/obs/home XDG_RUNTIME_DIR=/tmp/rt DISPLAY=:77 LIBGL_ALWAYS_SOFTWARE=1 QT_SCALE_FACTOR=2 QT_AUTO_SCREEN_SCALE_FACTOR=0
if ! xdpyinfo >/dev/null 2>&1; then Xvfb :77 -screen 0 2880x1620x24 +extension GLX > xvfb.log 2>&1 & echo $! > xvfb.pid; sleep 2; mkdir -p $HOME/.config/openbox; cat > $HOME/.config/openbox/rc.xml <<'X'
<openbox_config xmlns="http://openbox.org/3.4/rc"><applications><application class="*" type="normal"><decor>no</decor></application><application type="dialog"><decor>no</decor></application></applications></openbox_config>
X
openbox >/dev/null 2>&1 & echo $! > wm.pid; sleep 1; fi
obs --multi > obs.log 2>&1 & echo $! > obs.pid
