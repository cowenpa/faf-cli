import { inferProjectType, getApplicableSlots } from '../src/generators/faf-generator-championship';
import { type LocalScanResult } from '../src/engines/local-project-scanner';
const baseScanResult: LocalScanResult = {
  languages: [],
  languageStrings: [],
  primaryLanguage: 'Unknown',
  readme: { exists: false, sections: {} },
  hasLicense: false,
  hasTests: false,
  hasCiCd: false,
  hasDocker: false,
  totalFiles: 0,
  totalBytes: 0,
  topLevelStructure: [],
  qualityScore: 0,
  qualityTier: 'LOW',
  qualityFactors: {},
};

describe('inferProjectType', () => {
  it('should detect C++ library from scan data', () => {
    const scanResult = { ...baseScanResult, primaryLanguage: 'C++' };
    const inferred = inferProjectType(scanResult, undefined, null, 'python-generic');
    expect(inferred).toBe('library');
  });

  it('should detect Python tool with no setup files', () => {
    const scanResult = {
      ...baseScanResult,
      primaryLanguage: 'Python',
      topLevelStructure: [{ path: 'script.py', type: 'file' as const, size: 10 }],
    };
    const inferred = inferProjectType(scanResult, undefined, null, 'python-generic');
    expect(inferred).toBe('tool');
  });

  it('should fall back to original type when nothing else matches', () => {
    const scanResult = { ...baseScanResult, primaryLanguage: 'JavaScript' };
    const inferred = inferProjectType(scanResult, undefined, null, 'frontend');
    expect(inferred).toBe('frontend');
  });
});

describe('getApplicableSlots', () => {
  it('should return all categories for full-stack type', () => {
    const slots = getApplicableSlots('fullstack');
    expect(slots).toContain('project_name');
    expect(slots).toContain('framework');
    expect(slots).toContain('backend');
    expect(slots).toContain('hosting');
    expect(slots).toContain('who');
  });

  it('should exclude frontend/backend for cli type', () => {
    const slots = getApplicableSlots('cli');
    expect(slots).toContain('project_name');
    expect(slots).toContain('who');
    expect(slots).not.toContain('framework');
    expect(slots).not.toContain('backend');
  });

  it('should default to all categories for unknown type', () => {
    const slots = getApplicableSlots('unknown-type');
    expect(slots).toContain('project_name');
    expect(slots).toContain('framework');
    expect(slots).toContain('backend');
    expect(slots).toContain('hosting');
    expect(slots).toContain('who');
  });
});
