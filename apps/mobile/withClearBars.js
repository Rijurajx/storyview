const { withAndroidStyles } = require("expo/config-plugins");
// Lets the page colour continue behind Android's three navigation buttons.
module.exports = (config) =>
  withAndroidStyles(config, (result) => {
    const theme = result.modResults.resources.style.find(
      (s) => s.$.name === "AppTheme",
    );
    const name = "android:enforceNavigationBarContrast";
    theme.item = theme.item.filter((i) => i.$.name !== name);
    theme.item.push({ $: { name, "tools:targetApi": "29" }, _: "false" });
    return result;
  });
