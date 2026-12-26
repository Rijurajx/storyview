import { Directory, File, Paths } from "expo-file-system";
import { ImageManipulator, SaveFormat } from "expo-image-manipulator";
import { openDatabaseSync } from "expo-sqlite";
import { initialize, reconcile, type Files } from "./store";
const directory = new Directory(Paths.document, "prints");
export const photo = (name: string) => new File(directory, name);
export const files: Files = {
  names: () =>
    directory
      .list()
      .filter((f) => f instanceof File)
      .map((f) => f.name),
  async stage(uri, name) {
    if (!name.endsWith(".jpg")) {
      const original = new File(uri);
      if (!original.size) throw Error("Empty file");
      const staged = photo(name + ".tmp");
      await original.copy(staged);
      if (staged.size !== original.size) throw Error("Incomplete media");
      return;
    }
    const image = await ImageManipulator.manipulate(uri).renderAsync();
    if (!image.width || !image.height) throw Error("Unreadable print");
    const result = await image.saveAsync({
      format: SaveFormat.JPEG,
      compress: 0.93,
    });
    const temp = new File(result.uri);
    try {
      const pending = photo(name + ".tmp");
      await temp.copy(pending);
      if (!pending.size || pending.size !== temp.size)
        throw Error("Incomplete print");
    } finally {
      temp.delete();
    }
  },
  publish: (name) => photo(name + ".tmp").moveSync(photo(name)),
  remove: (name) => photo(name).delete(),
};
export function open() {
  directory.create({ idempotent: true });
  const db = openDatabaseSync("storyview.db");
  initialize(db);
  reconcile(db, files);
  return db;
}
