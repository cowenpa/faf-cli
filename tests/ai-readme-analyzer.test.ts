import { parseAIResponse } from '../src/engines/ai-readme-analyzer';

describe('parseAIResponse', () => {
  it('should parse clean JSON', () => {
    const text = JSON.stringify({
      description: 'A tool',
      who: 'Developers',
      what: 'Does X',
      why: 'Because',
      where: 'Local',
      when: '2025',
      how: 'Run it',
      topics: ['cli', 'tools'],
      projectType: 'cli',
    });

    const result = parseAIResponse(text, 'openrouter');
    expect(result).not.toBeNull();
    expect(result?.description).toBe('A tool');
    expect(result?.projectType).toBe('cli');
  });

  it('should extract JSON from markdown code block', () => {
    const text = `Here is your JSON:\n\n\`\`\`json\n{\n  \"description\": \"A library\",\n  \"topics\": [\"lib\"],\n  \"projectType\": \"library\"\n}\n\`\`\``;

    const result = parseAIResponse(text, 'anthropic');
    expect(result).not.toBeNull();
    expect(result?.description).toBe('A library');
    expect(result?.projectType).toBe('library');
  });

  it('should handle malformed AI responses gracefully', () => {
    const text = '{ invalid json';
    const result = parseAIResponse(text, 'openrouter');
    expect(result).toBeNull();
  });

  it('should return null for empty responses', () => {
    const result = parseAIResponse('', 'openrouter');
    expect(result).toBeNull();
  });
});
