// eslint-disable-next-line @typescript-eslint/triple-slash-reference -- also type-checked from src
/// <reference path="./piexifjs.d.ts" />
import piexif from "piexifjs";

export type PhotoMetadata = {
  make?: string;
  model?: string;
  software?: string;
  /** As cameras write it: "2026:02:27 22:41:09". No time zone. */
  takenAt?: string;
  gps?: { latitude: number; longitude: number };
};

const toBinary = (bytes: Uint8Array) =>
  Array.from(bytes, (byte) => String.fromCharCode(byte)).join("");
const fromBinary = (text: string) => Uint8Array.from(text, (char) => char.charCodeAt(0));

export function withMetadata(jpeg: Uint8Array, metadata: PhotoMetadata): Uint8Array {
  const { ImageIFD, ExifIFD, GPSIFD, GPSHelper } = piexif;
  const { make, model, software, takenAt, gps } = metadata;
  const exif = piexif.dump({
    "0th": {
      ...(make !== undefined && { [ImageIFD.Make]: make }),
      ...(model !== undefined && { [ImageIFD.Model]: model }),
      ...(software !== undefined && { [ImageIFD.Software]: software }),
    },
    Exif: { ...(takenAt !== undefined && { [ExifIFD.DateTimeOriginal]: takenAt }) },
    GPS: {
      ...(gps && {
        [GPSIFD.GPSLatitudeRef]: gps.latitude < 0 ? "S" : "N",
        [GPSIFD.GPSLatitude]: GPSHelper.degToDmsRational(Math.abs(gps.latitude)),
        [GPSIFD.GPSLongitudeRef]: gps.longitude < 0 ? "W" : "E",
        [GPSIFD.GPSLongitude]: GPSHelper.degToDmsRational(Math.abs(gps.longitude)),
      }),
    },
  });
  return fromBinary(piexif.insert(exif, toBinary(jpeg)));
}
