// Purpose: Unit tests for CSV upload validation + the schema-copy identity guarantee.
// Connects to: network-events.service.ts, dataset-schema.json (backend copy),
// ai-service/ml/models/feature_schema.json (AI copy written by ml/train.py).
// Run with `npm test` in backend/ (after `python -m ml.train` in ai-service/).
import * as fs from 'fs';
import * as path from 'path';
import { BadRequestException } from '@nestjs/common';
import { NetworkEventsService, DATASET_SCHEMA } from './network-events.service';

const actor = {
  userId: '00000000-0000-0000-0000-000000000001',
  email: 'analyst@test.local',
  fullName: 'Test Analyst',
  roleId: 2,
  roleName: 'Security Analyst',
  isActive: true,
};

function makeService() {
  const batchesRepo = {
    create: jest.fn((v: unknown) => ({ ...(v as object), id: 'batch-1' })),
    save: jest.fn(async (v: unknown) => v),
  };
  const eventsRepo = {};
  const predictionsRepo = {};
  const dataSource = {
    transaction: jest.fn(async (cb: (m: unknown) => Promise<void>) => {
      const manager = {
        create: (_e: unknown, v: unknown) => v,
        save: jest.fn(async () => undefined),
      };
      await cb(manager);
    }),
  };
  const audit = { record: jest.fn(async () => undefined) };
  const service = new NetworkEventsService(
    eventsRepo as never,
    batchesRepo as never,
    predictionsRepo as never,
    dataSource as never,
    audit as never,
  );
  return { service, batchesRepo, audit };
}

function headerLine(): string {
  return [
    ...DATASET_SCHEMA.feature_columns.map((f) => f.name),
    'Source IP',
    'Destination IP',
    'Source Port',
    'Destination Port',
    'ProtocolName',
    'Timestamp',
    'Label',
  ].join(',');
}

function dataLine(label = 'BENIGN'): string {
  const features = DATASET_SCHEMA.feature_columns.map(() => '1.5');
  return [...features, '10.0.0.1', '10.0.0.2', '1234', '80', 'TCP', '2024-01-01T00:00:00Z', label].join(',');
}

function fakeFile(csv: string): Express.Multer.File {
  return {
    originalname: 'test.csv',
    mimetype: 'text/csv',
    buffer: Buffer.from(csv, 'utf8'),
    size: Buffer.byteLength(csv),
  } as Express.Multer.File;
}

describe('NetworkEventsService CSV validation', () => {
  it('stores valid rows and reports counts', async () => {
    const { service } = makeService();
    const result = await service.uploadCsv(fakeFile(`${headerLine()}\n${dataLine()}\n`), actor);
    expect(result.validRows).toBe(1);
    expect(result.rejectedRows).toBe(0);
    expect(result.totalRows).toBe(1);
  });

  it('rejects rows with an unknown label but keeps valid rows', async () => {
    const { service } = makeService();
    const csv = `${headerLine()}\n${dataLine()}\n${dataLine('NOT_A_LABEL')}\n`;
    const result = await service.uploadCsv(fakeFile(csv), actor);
    expect(result.validRows).toBe(1);
    expect(result.rejectedRows).toBe(1);
    expect((result.rejectionReasons as string[]).join(' ')).toContain('unknown label');
  });

  it('rejects an upload whose header is missing required columns', async () => {
    const { service } = makeService();
    await expect(service.uploadCsv(fakeFile('a,b,c\n1,2,3\n'), actor)).rejects.toThrow(
      BadRequestException,
    );
  });

  it('rejects non-numeric feature values', async () => {
    const { service } = makeService();
    const badLine = dataLine().replace('1.5', 'not-a-number');
    const result = await service.uploadCsv(fakeFile(`${headerLine()}\n${badLine}\n`), actor);
    expect(result.validRows).toBe(0);
    expect(result.rejectedRows).toBe(1);
  });
});

describe('dataset schema copies', () => {
  it('backend schema and ai-service feature_schema.json are identical', () => {
    const aiSchemaPath = path.join(
      __dirname,
      '..',
      '..',
      '..',
      'ai-service',
      'ml',
      'models',
      'feature_schema.json',
    );
    expect(fs.existsSync(aiSchemaPath)).toBe(true);
    const aiSchema = JSON.parse(fs.readFileSync(aiSchemaPath, 'utf8'));
    const backendSchema = JSON.parse(
      fs.readFileSync(path.join(__dirname, 'schema', 'dataset-schema.json'), 'utf8'),
    );
    expect(aiSchema).toEqual(backendSchema);
    expect(aiSchema.feature_columns.map((f: { name: string }) => f.name)).toEqual(
      DATASET_SCHEMA.feature_columns.map((f) => f.name),
    );
  });
});
