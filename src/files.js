import * as DocumentPicker from 'expo-document-picker';
import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { Platform, Share } from 'react-native';

export async function saveFile(name, text) {
  if (Platform.OS === 'web') {
    const link = document.createElement('a');
    link.href = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
    link.download = name;
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 10000);
    return;
  }
  const file = new File(Paths.cache, name);
  file.create({ overwrite: true });
  file.write(text);
  await Sharing.shareAsync(file.uri, { mimeType: 'application/json', UTI: 'public.json', dialogTitle: 'เก็บไฟล์สำรอง' });
}

/** คืนข้อความในไฟล์ที่เลือก หรือ null ถ้ายกเลิก */
export async function pickFile() {
  // บางเครื่องไม่รู้จักชนิด .json จึงให้เลือกได้ทุกไฟล์ แล้วตรวจเนื้อหาเอง
  const result = await DocumentPicker.getDocumentAsync({ type: '*/*', copyToCacheDirectory: true });
  if (result.canceled) return null;
  const asset = result.assets[0];
  return asset.file ? asset.file.text() : new File(asset.uri).text();
}

/** คืน "copied" ถ้าเครื่องไม่มีหน้าต่างแชร์แล้วคัดลอกให้แทน */
export async function shareNote(message) {
  if (Platform.OS === 'web' && !navigator.share) {
    await navigator.clipboard.writeText(message);
    return 'copied';
  }
  await Share.share({ message });
  return 'shared';
}
