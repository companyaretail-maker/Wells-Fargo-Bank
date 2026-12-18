import 'dotenv/config';
import express from 'express';
import type { Request, Response } from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { requireAuth } from './src/middleware/auth.ts';
import type { AuthRequest } from './src/middleware/auth.ts';
import {
  createAppointmentRecord,
  createBusinessApplication,
  deleteAppointmentRecord,
  executeCardPayment,
  executeInternalTransfer,
  executeZelleOperation,
  getUserDashboardData,
} from './src/db/bankingRepo.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '100kb' }));

  // Authenticated Business Banking API Routes
  app.get('/api/dashboard', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const uid = req.user!.uid;
      const data = await getUserDashboardData(uid);
      res.json(data);
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : 'Unable to load dashboard.';
      res.status(500).json({ error: message });
    }
  });

  app.post('/api/zelle', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const uid = req.user!.uid;
      const { mode, counterparty, amount, memo } = req.body ?? {};

      if (mode !== 'send' && mode !== 'request') {
        return res.status(400).json({ error: 'Invalid Zelle® action type.' });
      }
      if (typeof counterparty !== 'string' || counterparty.trim().length < 2 || counterparty.trim().length > 120) {
        return res.status(400).json({ error: 'Please select or enter a valid recipient.' });
      }
      const numericAmount = Number(amount);
      if (!Number.isFinite(numericAmount) || numericAmount <= 0 || numericAmount > 250000) {
        return res.status(400).json({ error: 'Amount must be between $0.01 and $250,000.00.' });
      }
      const safeMemo = typeof memo === 'string' ? memo.trim().slice(0, 120) : '';
      const amountCents = Math.round(numericAmount * 100);

      const result = await executeZelleOperation({
        uid,
        mode,
        counterparty: counterparty.trim(),
        amountCents,
        memo: safeMemo,
      });

      res.status(201).json(result);
    } catch (error: unknown) {
      if (error instanceof Error && error.message === 'INSUFFICIENT_FUNDS') {
        return res.status(400).json({ error: 'Insufficient available balance in your business checking account.' });
      }
      const message = error instanceof Error ? error.message : 'Unable to complete Zelle® transfer.';
      res.status(500).json({ error: message });
    }
  });

  app.post('/api/transfers', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const uid = req.user!.uid;
      const { fromAccountId, toAccountId, amount } = req.body ?? {};

      const fromId = Number(fromAccountId);
      const toId = Number(toAccountId);
      const numericAmount = Number(amount);

      if (!Number.isInteger(fromId) || !Number.isInteger(toId) || fromId === toId) {
        return res.status(400).json({ error: 'Please select two different business accounts.' });
      }
      if (!Number.isFinite(numericAmount) || numericAmount <= 0 || numericAmount > 1000000) {
        return res.status(400).json({ error: 'Transfer amount must be between $0.01 and $1,000,000.00.' });
      }

      const amountCents = Math.round(numericAmount * 100);
      const result = await executeInternalTransfer({
        uid,
        fromAccountId: fromId,
        toAccountId: toId,
        amountCents,
      });

      res.status(201).json(result);
    } catch (error: unknown) {
      if (error instanceof Error && error.message === 'INSUFFICIENT_FUNDS') {
        return res.status(400).json({ error: 'Insufficient funds in the source account.' });
      }
      if (error instanceof Error && error.message === 'ACCOUNT_NOT_FOUND') {
        return res.status(404).json({ error: 'Selected account was not found.' });
      }
      const message = error instanceof Error ? error.message : 'Unable to process internal transfer.';
      res.status(500).json({ error: message });
    }
  });

  app.post('/api/applications', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const uid = req.user!.uid;
      const { productType, businessName, entityType, contactEmail, offerCode, details } = req.body ?? {};

      if (typeof productType !== 'string' || !productType.trim()) {
        return res.status(400).json({ error: 'Product type is required.' });
      }
      if (typeof businessName !== 'string' || businessName.trim().length < 2 || businessName.trim().length > 160) {
        return res.status(400).json({ error: 'Please enter a valid business name.' });
      }
      if (typeof contactEmail !== 'string' || !contactEmail.includes('@') || contactEmail.length > 160) {
        return res.status(400).json({ error: 'Please enter a valid contact email.' });
      }

      const saved = await createBusinessApplication({
        uid,
        productType: productType.trim().slice(0, 80),
        businessName: businessName.trim().slice(0, 160),
        entityType: typeof entityType === 'string' && entityType.trim() ? entityType.trim().slice(0, 80) : 'LLC',
        contactEmail: contactEmail.trim().slice(0, 160),
        offerCode: typeof offerCode === 'string' ? offerCode.trim().slice(0, 40) : undefined,
        detailsJson: details ? JSON.stringify(details).slice(0, 2000) : undefined,
      });

      res.status(201).json(saved);
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : 'Unable to save application.';
      res.status(500).json({ error: message });
    }
  });

  app.post('/api/appointments', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const uid = req.user!.uid;
      const { contactName, businessName, contactEmail, topic, meetingMode, preferredDate, preferredTime } =
        req.body ?? {};

      if (typeof contactEmail !== 'string' || !contactEmail.includes('@')) {
        return res.status(400).json({ error: 'A valid business email is required.' });
      }
      if (typeof topic !== 'string' || !topic.trim()) {
        return res.status(400).json({ error: 'Please select an appointment topic.' });
      }

      const saved = await createAppointmentRecord({
        uid,
        contactName: typeof contactName === 'string' && contactName.trim() ? contactName.trim().slice(0, 120) : req.user!.name || 'Business Owner',
        businessName: typeof businessName === 'string' && businessName.trim() ? businessName.trim().slice(0, 160) : 'My Business',
        contactEmail: contactEmail.trim().slice(0, 160),
        topic: topic.trim().slice(0, 160),
        meetingMode: typeof meetingMode === 'string' && meetingMode.trim() ? meetingMode.trim().slice(0, 60) : 'In-branch visit',
        preferredDate: typeof preferredDate === 'string' && preferredDate.trim() ? preferredDate.trim().slice(0, 30) : '2026-12-10',
        preferredTime: typeof preferredTime === 'string' && preferredTime.trim() ? preferredTime.trim().slice(0, 30) : '10:30 AM',
      });

      res.status(201).json(saved);
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : 'Unable to schedule appointment.';
      res.status(500).json({ error: message });
    }
  });

  app.delete('/api/appointments/:id', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const uid = req.user!.uid;
      const appointmentId = Number(req.params.id);
      if (!Number.isInteger(appointmentId) || appointmentId <= 0) {
        return res.status(400).json({ error: 'Invalid appointment ID.' });
      }
      const deleted = await deleteAppointmentRecord(uid, appointmentId);
      if (!deleted) {
        return res.status(404).json({ error: 'Appointment not found.' });
      }
      res.json({ deletedId: deleted.id });
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : 'Unable to cancel appointment.';
      res.status(500).json({ error: message });
    }
  });

  app.post('/api/card-payments', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const uid = req.user!.uid;
      const { fromAccountId, cardAccountId, amount } = req.body ?? {};

      const fromId = Number(fromAccountId);
      const cardId = Number(cardAccountId);
      const numericAmount = Number(amount);

      if (!Number.isInteger(fromId) || !Number.isInteger(cardId)) {
        return res.status(400).json({ error: 'Please select a funding account and credit card.' });
      }
      if (!Number.isFinite(numericAmount) || numericAmount <= 0 || numericAmount > 250000) {
        return res.status(400).json({ error: 'Payment amount must be greater than $0.00.' });
      }

      const amountCents = Math.round(numericAmount * 100);
      const result = await executeCardPayment({
        uid,
        fromAccountId: fromId,
        cardAccountId: cardId,
        amountCents,
      });

      res.status(201).json(result);
    } catch (error: unknown) {
      if (error instanceof Error && error.message === 'INSUFFICIENT_FUNDS') {
        return res.status(400).json({ error: 'Insufficient funds in the selected deposit account.' });
      }
      if (error instanceof Error && error.message === 'EXCEEDS_CARD_BALANCE') {
        return res.status(400).json({ error: 'Payment amount cannot exceed your current card balance.' });
      }
      if (error instanceof Error && error.message === 'ACCOUNT_NOT_FOUND') {
        return res.status(404).json({ error: 'Selected account was not found.' });
      }
      const message = error instanceof Error ? error.message : 'Unable to process card payment.';
      res.status(500).json({ error: message });
    }
  });

  // Vite dev middleware or static production serving
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
