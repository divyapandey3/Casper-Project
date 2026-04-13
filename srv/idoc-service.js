const cds = require('@sap/cds');

/**
 * IDoc Service Implementation — Connects UI to real SAP IDoc monitoring
 *
 * Each handler calls into sap-idoc-monitor.js which tries real SAP first,
 * then falls back to mock data when the system is unreachable.
 */
module.exports = class IDocService extends cds.ApplicationService {

  async init() {
    // Load the IDoc monitor and ADT client
    this.idocMonitor = require('./lib/sap-idoc-monitor');
    this.adtClient = require('./lib/sap-adt-client');

    // ---- Function handlers ----

    this.on('getOverview', async (req) => {
      const daysBack = req.data.daysBack || 7;
      const result = await this.idocMonitor.getIdocOverview({ daysBack });
      return JSON.stringify(result);
    });

    this.on('getFailedIdocs', async (req) => {
      const daysBack = req.data.daysBack || 7;
      const limit = req.data.limit || 200;
      const result = await this.idocMonitor.getFailedIdocs({ daysBack, limit });
      return JSON.stringify(result);
    });

    this.on('getIdocDetail', async (req) => {
      const { docnum } = req.data;
      if (!docnum) return req.error(400, 'docnum is required');
      const result = await this.idocMonitor.getIdocDetails(docnum);
      return JSON.stringify(result);
    });

    this.on('getPartnerProfile', async (req) => {
      const { partner, partnerType, mestype } = req.data;
      if (!partner) return req.error(400, 'partner is required');
      const result = await this.idocMonitor.getPartnerProfile(partner, partnerType, mestype);
      return JSON.stringify(result);
    });

    this.on('getStatusCounts', async (req) => {
      const result = await this.idocMonitor.getIdocStatusCounts();
      return JSON.stringify(result);
    });

    this.on('testConnection', async (req) => {
      const result = await this.adtClient.testConnection();
      return JSON.stringify(result);
    });

    // ---- Action handlers ----

    this.on('reprocessIdocs', async (req) => {
      const { docnums } = req.data;
      if (!docnums || docnums.length === 0) {
        return req.error(400, 'At least one docnum is required');
      }
      const result = await this.idocMonitor.reprocessIdocs(docnums);
      return JSON.stringify(result);
    });

    await super.init();
  }
};
