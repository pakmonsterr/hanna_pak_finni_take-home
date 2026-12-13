/** The seven patient endpoints (spec: API → Endpoints), under `/api/v1`. */
import {
  ListQuerySchema,
  MutationQuerySchema,
  PatientCreateSchema,
  PatientUpdateSchema,
  type PatientListResponse,
  type PatientHistoryResponse,
} from '@fakey/shared';
import { Router } from 'express';
import * as db from '../db/patients';
import { notFound } from '../http/errors';
import { NoQuerySchema, parse, parseId } from '../http/validate';
import * as service from './patient-service';

const INVALID_PATIENT = 'Invalid patient data';
const INVALID_QUERY = 'Invalid query parameters';

export function patientsRouter(): Router {
  const router = Router();

  router.get('/patients', async (req, res) => {
    const query = parse(ListQuerySchema, req.query, INVALID_QUERY);
    const { data, total } = await db.listPatients(query);
    const body: PatientListResponse = { data, total, page: query.page, pageSize: query.pageSize };
    res.json(body);
  });

  router.get('/patients/stats', async (req, res) => {
    parse(NoQuerySchema, req.query, INVALID_QUERY);
    res.json(await db.getStats());
  });

  router.get('/patients/:id', async (req, res) => {
    const id = parseId(req.params.id);
    parse(NoQuerySchema, req.query, INVALID_QUERY);
    const patient = await db.getPatient(id);
    if (patient === null) throw notFound();
    res.json(patient);
  });

  router.get('/patients/:id/history', async (req, res) => {
    const id = parseId(req.params.id);
    parse(NoQuerySchema, req.query, INVALID_QUERY);
    if ((await db.getPatient(id)) === null) throw notFound();
    const body: PatientHistoryResponse = { data: await db.getPatientHistory(id) };
    res.json(body);
  });

  router.post('/patients', async (req, res) => {
    const { confirmDuplicate } = parse(MutationQuerySchema, req.query, INVALID_QUERY);
    const fields = parse(PatientCreateSchema, req.body, INVALID_PATIENT);
    const patient = await service.createPatient(fields, confirmDuplicate);
    res.status(201).location(`${req.baseUrl}/patients/${patient.id}`).json(patient);
  });

  router.patch('/patients/:id', async (req, res) => {
    const id = parseId(req.params.id);
    const { confirmDuplicate } = parse(MutationQuerySchema, req.query, INVALID_QUERY);
    const update = parse(PatientUpdateSchema, req.body, INVALID_PATIENT);
    res.json(await service.updatePatient(id, update, confirmDuplicate));
  });

  router.delete('/patients/:id', async (req, res) => {
    const id = parseId(req.params.id);
    parse(NoQuerySchema, req.query, INVALID_QUERY);
    if (!(await db.softDeletePatient(id))) throw notFound();
    res.status(204).end();
  });

  return router;
}
