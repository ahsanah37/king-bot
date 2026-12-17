#!/system/bin/sh
# Kill all bot processes
for p in $(pgrep -f "node index.js"); do
    echo "killing bot $p"
    kill -9 "$p" 2>/dev/null
done
sleep 2
echo "--- remaining bot processes ---"
pgrep -af "node index.js" 2>/dev/null || echo "none"
echo "done"
