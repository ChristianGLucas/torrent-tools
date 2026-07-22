// package: christiangeorgelucas.torrent_tools
// file: messages.proto

import * as jspb from "google-protobuf";

export class TorrentFile extends jspb.Message {
  getData(): Uint8Array | string;
  getData_asU8(): Uint8Array;
  getData_asB64(): string;
  setData(value: Uint8Array | string): void;

  serializeBinary(): Uint8Array;
  toObject(includeInstance?: boolean): TorrentFile.AsObject;
  static toObject(includeInstance: boolean, msg: TorrentFile): TorrentFile.AsObject;
  static extensions: {[key: number]: jspb.ExtensionFieldInfo<jspb.Message>};
  static extensionsBinary: {[key: number]: jspb.ExtensionFieldBinaryInfo<jspb.Message>};
  static serializeBinaryToWriter(message: TorrentFile, writer: jspb.BinaryWriter): void;
  static deserializeBinary(bytes: Uint8Array): TorrentFile;
  static deserializeBinaryFromReader(message: TorrentFile, reader: jspb.BinaryReader): TorrentFile;
}

export namespace TorrentFile {
  export type AsObject = {
    data: Uint8Array | string,
  }
}

export class TorrentEntry extends jspb.Message {
  getPath(): string;
  setPath(value: string): void;

  getLength(): number;
  setLength(value: number): void;

  serializeBinary(): Uint8Array;
  toObject(includeInstance?: boolean): TorrentEntry.AsObject;
  static toObject(includeInstance: boolean, msg: TorrentEntry): TorrentEntry.AsObject;
  static extensions: {[key: number]: jspb.ExtensionFieldInfo<jspb.Message>};
  static extensionsBinary: {[key: number]: jspb.ExtensionFieldBinaryInfo<jspb.Message>};
  static serializeBinaryToWriter(message: TorrentEntry, writer: jspb.BinaryWriter): void;
  static deserializeBinary(bytes: Uint8Array): TorrentEntry;
  static deserializeBinaryFromReader(message: TorrentEntry, reader: jspb.BinaryReader): TorrentEntry;
}

export namespace TorrentEntry {
  export type AsObject = {
    path: string,
    length: number,
  }
}

export class TorrentInfo extends jspb.Message {
  getName(): string;
  setName(value: string): void;

  getAnnounce(): string;
  setAnnounce(value: string): void;

  clearAnnounceListList(): void;
  getAnnounceListList(): Array<string>;
  setAnnounceListList(value: Array<string>): void;
  addAnnounceList(value: string, index?: number): string;

  getComment(): string;
  setComment(value: string): void;

  getCreatedBy(): string;
  setCreatedBy(value: string): void;

  getCreationDate(): number;
  setCreationDate(value: number): void;

  getHasCreationDate(): boolean;
  setHasCreationDate(value: boolean): void;

  getEncoding(): string;
  setEncoding(value: string): void;

  getIsPrivate(): boolean;
  setIsPrivate(value: boolean): void;

  getPieceLength(): number;
  setPieceLength(value: number): void;

  getNumPieces(): number;
  setNumPieces(value: number): void;

  getTotalSize(): number;
  setTotalSize(value: number): void;

  getIsMultiFile(): boolean;
  setIsMultiFile(value: boolean): void;

  getFileCount(): number;
  setFileCount(value: number): void;

  getInfoHashHex(): string;
  setInfoHashHex(value: string): void;

  getInfoHashBase32(): string;
  setInfoHashBase32(value: string): void;

  getError(): string;
  setError(value: string): void;

  serializeBinary(): Uint8Array;
  toObject(includeInstance?: boolean): TorrentInfo.AsObject;
  static toObject(includeInstance: boolean, msg: TorrentInfo): TorrentInfo.AsObject;
  static extensions: {[key: number]: jspb.ExtensionFieldInfo<jspb.Message>};
  static extensionsBinary: {[key: number]: jspb.ExtensionFieldBinaryInfo<jspb.Message>};
  static serializeBinaryToWriter(message: TorrentInfo, writer: jspb.BinaryWriter): void;
  static deserializeBinary(bytes: Uint8Array): TorrentInfo;
  static deserializeBinaryFromReader(message: TorrentInfo, reader: jspb.BinaryReader): TorrentInfo;
}

export namespace TorrentInfo {
  export type AsObject = {
    name: string,
    announce: string,
    announceListList: Array<string>,
    comment: string,
    createdBy: string,
    creationDate: number,
    hasCreationDate: boolean,
    encoding: string,
    isPrivate: boolean,
    pieceLength: number,
    numPieces: number,
    totalSize: number,
    isMultiFile: boolean,
    fileCount: number,
    infoHashHex: string,
    infoHashBase32: string,
    error: string,
  }
}

export class InfoHash extends jspb.Message {
  getHex(): string;
  setHex(value: string): void;

  getBase32(): string;
  setBase32(value: string): void;

  getError(): string;
  setError(value: string): void;

  serializeBinary(): Uint8Array;
  toObject(includeInstance?: boolean): InfoHash.AsObject;
  static toObject(includeInstance: boolean, msg: InfoHash): InfoHash.AsObject;
  static extensions: {[key: number]: jspb.ExtensionFieldInfo<jspb.Message>};
  static extensionsBinary: {[key: number]: jspb.ExtensionFieldBinaryInfo<jspb.Message>};
  static serializeBinaryToWriter(message: InfoHash, writer: jspb.BinaryWriter): void;
  static deserializeBinary(bytes: Uint8Array): InfoHash;
  static deserializeBinaryFromReader(message: InfoHash, reader: jspb.BinaryReader): InfoHash;
}

export namespace InfoHash {
  export type AsObject = {
    hex: string,
    base32: string,
    error: string,
  }
}

export class FileList extends jspb.Message {
  clearFilesList(): void;
  getFilesList(): Array<TorrentEntry>;
  setFilesList(value: Array<TorrentEntry>): void;
  addFiles(value?: TorrentEntry, index?: number): TorrentEntry;

  getIsMultiFile(): boolean;
  setIsMultiFile(value: boolean): void;

  getTotalSize(): number;
  setTotalSize(value: number): void;

  getFileCount(): number;
  setFileCount(value: number): void;

  getTruncated(): boolean;
  setTruncated(value: boolean): void;

  getError(): string;
  setError(value: string): void;

  serializeBinary(): Uint8Array;
  toObject(includeInstance?: boolean): FileList.AsObject;
  static toObject(includeInstance: boolean, msg: FileList): FileList.AsObject;
  static extensions: {[key: number]: jspb.ExtensionFieldInfo<jspb.Message>};
  static extensionsBinary: {[key: number]: jspb.ExtensionFieldBinaryInfo<jspb.Message>};
  static serializeBinaryToWriter(message: FileList, writer: jspb.BinaryWriter): void;
  static deserializeBinary(bytes: Uint8Array): FileList;
  static deserializeBinaryFromReader(message: FileList, reader: jspb.BinaryReader): FileList;
}

export namespace FileList {
  export type AsObject = {
    filesList: Array<TorrentEntry.AsObject>,
    isMultiFile: boolean,
    totalSize: number,
    fileCount: number,
    truncated: boolean,
    error: string,
  }
}

export class TrackerList extends jspb.Message {
  clearTrackersList(): void;
  getTrackersList(): Array<string>;
  setTrackersList(value: Array<string>): void;
  addTrackers(value: string, index?: number): string;

  getError(): string;
  setError(value: string): void;

  serializeBinary(): Uint8Array;
  toObject(includeInstance?: boolean): TrackerList.AsObject;
  static toObject(includeInstance: boolean, msg: TrackerList): TrackerList.AsObject;
  static extensions: {[key: number]: jspb.ExtensionFieldInfo<jspb.Message>};
  static extensionsBinary: {[key: number]: jspb.ExtensionFieldBinaryInfo<jspb.Message>};
  static serializeBinaryToWriter(message: TrackerList, writer: jspb.BinaryWriter): void;
  static deserializeBinary(bytes: Uint8Array): TrackerList;
  static deserializeBinaryFromReader(message: TrackerList, reader: jspb.BinaryReader): TrackerList;
}

export namespace TrackerList {
  export type AsObject = {
    trackersList: Array<string>,
    error: string,
  }
}

export class MagnetLinkInput extends jspb.Message {
  getData(): Uint8Array | string;
  getData_asU8(): Uint8Array;
  getData_asB64(): string;
  setData(value: Uint8Array | string): void;

  getMaxTrackers(): number;
  setMaxTrackers(value: number): void;

  serializeBinary(): Uint8Array;
  toObject(includeInstance?: boolean): MagnetLinkInput.AsObject;
  static toObject(includeInstance: boolean, msg: MagnetLinkInput): MagnetLinkInput.AsObject;
  static extensions: {[key: number]: jspb.ExtensionFieldInfo<jspb.Message>};
  static extensionsBinary: {[key: number]: jspb.ExtensionFieldBinaryInfo<jspb.Message>};
  static serializeBinaryToWriter(message: MagnetLinkInput, writer: jspb.BinaryWriter): void;
  static deserializeBinary(bytes: Uint8Array): MagnetLinkInput;
  static deserializeBinaryFromReader(message: MagnetLinkInput, reader: jspb.BinaryReader): MagnetLinkInput;
}

export namespace MagnetLinkInput {
  export type AsObject = {
    data: Uint8Array | string,
    maxTrackers: number,
  }
}

export class MagnetLink extends jspb.Message {
  getUri(): string;
  setUri(value: string): void;

  getInfoHashHex(): string;
  setInfoHashHex(value: string): void;

  getError(): string;
  setError(value: string): void;

  serializeBinary(): Uint8Array;
  toObject(includeInstance?: boolean): MagnetLink.AsObject;
  static toObject(includeInstance: boolean, msg: MagnetLink): MagnetLink.AsObject;
  static extensions: {[key: number]: jspb.ExtensionFieldInfo<jspb.Message>};
  static extensionsBinary: {[key: number]: jspb.ExtensionFieldBinaryInfo<jspb.Message>};
  static serializeBinaryToWriter(message: MagnetLink, writer: jspb.BinaryWriter): void;
  static deserializeBinary(bytes: Uint8Array): MagnetLink;
  static deserializeBinaryFromReader(message: MagnetLink, reader: jspb.BinaryReader): MagnetLink;
}

export namespace MagnetLink {
  export type AsObject = {
    uri: string,
    infoHashHex: string,
    error: string,
  }
}

export class ValidationResult extends jspb.Message {
  getValid(): boolean;
  setValid(value: boolean): void;

  clearIssuesList(): void;
  getIssuesList(): Array<string>;
  setIssuesList(value: Array<string>): void;
  addIssues(value: string, index?: number): string;

  getError(): string;
  setError(value: string): void;

  serializeBinary(): Uint8Array;
  toObject(includeInstance?: boolean): ValidationResult.AsObject;
  static toObject(includeInstance: boolean, msg: ValidationResult): ValidationResult.AsObject;
  static extensions: {[key: number]: jspb.ExtensionFieldInfo<jspb.Message>};
  static extensionsBinary: {[key: number]: jspb.ExtensionFieldBinaryInfo<jspb.Message>};
  static serializeBinaryToWriter(message: ValidationResult, writer: jspb.BinaryWriter): void;
  static deserializeBinary(bytes: Uint8Array): ValidationResult;
  static deserializeBinaryFromReader(message: ValidationResult, reader: jspb.BinaryReader): ValidationResult;
}

export namespace ValidationResult {
  export type AsObject = {
    valid: boolean,
    issuesList: Array<string>,
    error: string,
  }
}

export class BencodeInput extends jspb.Message {
  getData(): Uint8Array | string;
  getData_asU8(): Uint8Array;
  getData_asB64(): string;
  setData(value: Uint8Array | string): void;

  serializeBinary(): Uint8Array;
  toObject(includeInstance?: boolean): BencodeInput.AsObject;
  static toObject(includeInstance: boolean, msg: BencodeInput): BencodeInput.AsObject;
  static extensions: {[key: number]: jspb.ExtensionFieldInfo<jspb.Message>};
  static extensionsBinary: {[key: number]: jspb.ExtensionFieldBinaryInfo<jspb.Message>};
  static serializeBinaryToWriter(message: BencodeInput, writer: jspb.BinaryWriter): void;
  static deserializeBinary(bytes: Uint8Array): BencodeInput;
  static deserializeBinaryFromReader(message: BencodeInput, reader: jspb.BinaryReader): BencodeInput;
}

export namespace BencodeInput {
  export type AsObject = {
    data: Uint8Array | string,
  }
}

export class BencodeDecoded extends jspb.Message {
  getJson(): string;
  setJson(value: string): void;

  getError(): string;
  setError(value: string): void;

  serializeBinary(): Uint8Array;
  toObject(includeInstance?: boolean): BencodeDecoded.AsObject;
  static toObject(includeInstance: boolean, msg: BencodeDecoded): BencodeDecoded.AsObject;
  static extensions: {[key: number]: jspb.ExtensionFieldInfo<jspb.Message>};
  static extensionsBinary: {[key: number]: jspb.ExtensionFieldBinaryInfo<jspb.Message>};
  static serializeBinaryToWriter(message: BencodeDecoded, writer: jspb.BinaryWriter): void;
  static deserializeBinary(bytes: Uint8Array): BencodeDecoded;
  static deserializeBinaryFromReader(message: BencodeDecoded, reader: jspb.BinaryReader): BencodeDecoded;
}

export namespace BencodeDecoded {
  export type AsObject = {
    json: string,
    error: string,
  }
}

export class BencodeEncodeInput extends jspb.Message {
  getJson(): string;
  setJson(value: string): void;

  serializeBinary(): Uint8Array;
  toObject(includeInstance?: boolean): BencodeEncodeInput.AsObject;
  static toObject(includeInstance: boolean, msg: BencodeEncodeInput): BencodeEncodeInput.AsObject;
  static extensions: {[key: number]: jspb.ExtensionFieldInfo<jspb.Message>};
  static extensionsBinary: {[key: number]: jspb.ExtensionFieldBinaryInfo<jspb.Message>};
  static serializeBinaryToWriter(message: BencodeEncodeInput, writer: jspb.BinaryWriter): void;
  static deserializeBinary(bytes: Uint8Array): BencodeEncodeInput;
  static deserializeBinaryFromReader(message: BencodeEncodeInput, reader: jspb.BinaryReader): BencodeEncodeInput;
}

export namespace BencodeEncodeInput {
  export type AsObject = {
    json: string,
  }
}

export class BencodeEncoded extends jspb.Message {
  getData(): Uint8Array | string;
  getData_asU8(): Uint8Array;
  getData_asB64(): string;
  setData(value: Uint8Array | string): void;

  getError(): string;
  setError(value: string): void;

  serializeBinary(): Uint8Array;
  toObject(includeInstance?: boolean): BencodeEncoded.AsObject;
  static toObject(includeInstance: boolean, msg: BencodeEncoded): BencodeEncoded.AsObject;
  static extensions: {[key: number]: jspb.ExtensionFieldInfo<jspb.Message>};
  static extensionsBinary: {[key: number]: jspb.ExtensionFieldBinaryInfo<jspb.Message>};
  static serializeBinaryToWriter(message: BencodeEncoded, writer: jspb.BinaryWriter): void;
  static deserializeBinary(bytes: Uint8Array): BencodeEncoded;
  static deserializeBinaryFromReader(message: BencodeEncoded, reader: jspb.BinaryReader): BencodeEncoded;
}

export namespace BencodeEncoded {
  export type AsObject = {
    data: Uint8Array | string,
    error: string,
  }
}

