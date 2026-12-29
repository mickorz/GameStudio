echo "=== filter shape/vector/solid"
photocraft-cli commands 2>&1 | grep -iE 'shape|vector|solid|fillColor|path\.' | head -60
echo "=== filter adjust/hue/sat/color"
photocraft-cli commands 2>&1 | grep -iE 'adjust|hue|satur|colorBalance|color\.' | head -80
echo "=== filter layer. properties"
photocraft-cli commands --filter layer. 2>&1 | head -120
