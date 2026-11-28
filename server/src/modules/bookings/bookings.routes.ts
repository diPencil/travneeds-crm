import { Router } from 'express';
import { z } from 'zod';
import {
  bookingAmountPattern,
  bookingPriceBases,
} from '../../../../shared/bookings/catalogue-booking.js';
import { readCatalogueBookingOptions } from './catalogue-booking.service.js';
import { bookingStatuses } from '../../../../shared/bookings/booking.contracts.js';
import { requireCsrf, requireSession } from '../auth/auth.middleware.js';
import { bookingCandidates, listBookings, readBooking } from './bookings.repository.js';
import {
  createBooking,
  convertQuotationBookingFile,
  readQuotationBookingFile,
  createCatalogueBooking,
  setBookingStatus,
  settleBookingCancellation,
} from './bookings.service.js';
import { cancelBookingSettlementInput } from '../finance/payment.validation.js';

const idInput = z.string().regex(/^[1-9]\d{0,18}$/);
const optionalIdInput = z.union([z.literal(''), idInput]);
const version = z.number().int().positive();
const status = z.enum(bookingStatuses);
const optionalStatus = z.union([z.literal(''), status]);
const search = z.string().trim().max(120).default('');
const amount = z.string().regex(bookingAmountPattern);
export const bookingsRouter = Router();
bookingsRouter.use(requireSession);
bookingsRouter.get('/', async (request, response) => {
  const query = z
    .object({
      search,
      status: optionalStatus.optional().transform((val) => val || undefined),
      customerId: optionalIdInput.optional().transform((val) => val || undefined),
      page: z.coerce.number().int().min(1).max(10000).default(1),
      pageSize: z.coerce.number().int().min(1).max(100).default(50),
      sortKey: z.string().max(50).optional(),
      sortDirection: z.enum(['asc', 'desc']).optional(),
      exportAll: z
        .union([z.enum(['true', 'false']), z.literal('')])
        .transform((val) => val === 'true')
        .optional()
        .default(false),
    })
    .parse(request.query);
  response.json(await listBookings(response.locals.session.user, query));
});
bookingsRouter.get('/candidates', async (request, response) => {
  const query = z
    .object({
      search,
      customerId: optionalIdInput.optional().transform((val) => val || undefined),
    })
    .parse(request.query);
  response.json({
    quotations: await bookingCandidates(
      response.locals.session.user,
      query.search,
      query.customerId,
    ),
  });
});
bookingsRouter.get('/quotation/:id/file', async (request, response) => {
  response.json(
    await readQuotationBookingFile(response.locals.session.user, idInput.parse(request.params.id)),
  );
});
bookingsRouter.post('/quotation/:id/file', requireCsrf, async (request, response) => {
  const input = z.object({ quotationVersion: version }).strict().parse(request.body);
  response.json(
    await convertQuotationBookingFile(
      response.locals.session.user,
      idInput.parse(request.params.id),
      input.quotationVersion,
    ),
  );
});
bookingsRouter.get('/quotation/:id', async (request, response) => {
  response.json(
    await readBooking(response.locals.session.user, {
      quotationId: idInput.parse(request.params.id),
    }),
  );
});
bookingsRouter.get('/catalogue/options', async (_request, response) => {
  response.json(await readCatalogueBookingOptions());
});
bookingsRouter.get('/:id', async (request, response) => {
  response.json(
    await readBooking(response.locals.session.user, { id: idInput.parse(request.params.id) }),
  );
});
bookingsRouter.post('/', requireCsrf, async (request, response) => {
  const input = z
    .object({
      quotationId: idInput,
      quotationVersion: version,
      completion: z
        .object({
          customerId: idInput.optional(),
          startDate: z.iso.date().optional(),
          endDate: z.iso.date().optional(),
          totalAmount: amount.optional(),
          supplierCost: amount.optional(),
          onRequestPrices: z.array(amount).max(100).optional(),
          onRequestCosts: z.array(amount.nullable()).max(100).optional(),
          notes: z.string().trim().max(2000).optional(),
        })
        .strict()
        .optional(),
      requestKey: z.uuid(),
      confirmImmediately: z.boolean().default(false),
    })
    .strict()
    .parse(request.body);
  response.status(201).json(await createBooking(response.locals.session.user, input));
});
bookingsRouter.post('/catalogue', requireCsrf, async (request, response) => {
  const input = z
    .object({
      catalogueEntryId: z.uuid(),
      customerId: idInput,
      startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
      endDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
      adults: z.number().int().min(1).max(60),
      children: z.number().int().min(0).max(60).default(0),
      infants: z.number().int().min(0).max(60).default(0),
      agentId: z.string().uuid(),
      currency: z.string().regex(/^[A-Z]{3}$/),
      totalAmount: amount.optional(),
      supplierCostAmount: amount.nullable().optional(),
      pricing: z
        .object({
          entryVersion: version,
          basis: z.enum(bookingPriceBases),
          roomCount: z.number().int().min(1).max(60),
          room: z.object({ id: z.uuid(), version }).strict().optional(),
          mealId: z.uuid().optional(),
          destinationId: z.uuid().optional(),
          supplierId: idInput.optional(),
          unitPrice: amount.optional(),
          unitCost: amount.nullable().optional(),
          addOns: z
            .array(
              z
                .object({
                  id: z.uuid(),
                  version,
                  quantity: z.number().int().min(1).max(1000),
                  unitPrice: amount.optional(),
                  unitCost: amount.nullable().optional(),
                })
                .strict(),
            )
            .max(30)
            .refine((items) => new Set(items.map(({ id }) => id)).size === items.length),
        })
        .strict()
        .optional(),
      notes: z.string().trim().max(2000).default(''),
      confirmImmediately: z.boolean().default(false),
      requestKey: z.uuid(),
    })
    .strict()
    .refine((body) =>
      body.pricing
        ? body.totalAmount === undefined && body.supplierCostAmount === undefined
        : body.totalAmount !== undefined && body.supplierCostAmount !== undefined,
    )
    .parse(request.body);
  response.status(201).json(await createCatalogueBooking(response.locals.session.user, input));
});
bookingsRouter.patch('/:id/status', requireCsrf, async (request, response) => {
  const input = z.object({ version, status }).strict().parse(request.body);
  response.json(
    await setBookingStatus(
      response.locals.session.user,
      idInput.parse(request.params.id),
      input.version,
      input.status,
    ),
  );
});

bookingsRouter.post('/:id/cancel-settlement', requireCsrf, async (request, response) => {
  const input = cancelBookingSettlementInput.parse(request.body);
  response.json(
    await settleBookingCancellation(
      response.locals.session.user,
      idInput.parse(request.params.id),
      input,
    ),
  );
});
