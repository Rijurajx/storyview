const { withAppDelegate } = require("expo/config-plugins");
module.exports = (config) =>
  withAppDelegate(config, (result) => {
    const file = result.modResults;
    const anchor = "let delegate = ReactNativeDelegate()";
    const marker = "// Storyview private storage";
    if (file.contents.includes(marker)) return result;
    if (!file.contents.includes(anchor))
      throw Error("Review iOS storage setup before upgrading Expo");
    file.contents = file.contents.replace(
      anchor,
      `${marker}
    do {
      let manager = FileManager.default
      let documents = try manager.url(for: .documentDirectory, in: .userDomainMask, appropriateFor: nil, create: true)
      for folder in ["SQLite", "prints"] {
        var location = documents.appendingPathComponent(folder, isDirectory: true)
        try manager.createDirectory(at: location, withIntermediateDirectories: true)
        var flags = URLResourceValues()
        flags.isExcludedFromBackup = true
        try location.setResourceValues(flags)
      }
    } catch {
      return false
    }
    ${anchor}`,
    );
    return result;
  });
