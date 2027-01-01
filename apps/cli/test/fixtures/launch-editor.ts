import { launchEditor } from "../../src/modules/editor";

const [editor, filePath] = process.argv.slice(2) as [string, string];

await launchEditor(editor, filePath);
