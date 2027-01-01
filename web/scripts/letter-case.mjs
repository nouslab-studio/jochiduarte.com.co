// Loaded before Angular builds, so that a Mac gives the same files as GitHub. A Mac does not tell `Documents` from
// `documents`: TypeScript then writes the project's folder in small letters, Angular no longer finds the project in it,
// and the whole path of that computer gets into the code and changes its short names.
import ts from 'typescript';

ts.sys.useCaseSensitiveFileNames = true;
