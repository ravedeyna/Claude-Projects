#!/bin/bash
# Switches the package to the dark MT icon. Run this BEFORE install.command or make-shareable-app.command.
cd "$(dirname "$0")/.."
rm -rf app-icon/AppIcon.appiconset
cp -R alt-icons/dark/AppIcon.appiconset app-icon/AppIcon.appiconset
cp alt-icons/dark/extension-icons/*.png extension/icons/
echo "Dark icon selected. Now double-click install.command or make-shareable-app.command."
printf "\nPress Return to close."
read -r _ || true
