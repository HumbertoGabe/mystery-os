declare module "piexifjs" {
  type Tags = Record<number, string | number | [number, number] | [number, number][]>;
  type Exif = { "0th"?: Tags; Exif?: Tags; GPS?: Tags };
  const piexif: {
    /** Both work on binary strings, one character per byte. */
    dump(exif: Exif): string;
    insert(exif: string, jpeg: string): string;
    ImageIFD: { Make: number; Model: number; Software: number; DateTime: number };
    ExifIFD: { DateTimeOriginal: number; DateTimeDigitized: number };
    GPSIFD: {
      GPSLatitudeRef: number;
      GPSLatitude: number;
      GPSLongitudeRef: number;
      GPSLongitude: number;
    };
    GPSHelper: { degToDmsRational(degrees: number): [number, number][] };
  };
  export default piexif;
}
