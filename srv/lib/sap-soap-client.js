/**
 * SAP SOAP Client — RFC Function Module calls over HTTP via SAP SOAP Runtime
 *
 * Endpoint pattern: http://<host>:<port>/sap/bc/srt/rfc/sap/<fm_name_lowercase>
 * Or SOAP webservice: http://<host>:<port>/sap/bc/soap/rfc
 *
 * Uses SAP's built-in SOAP Runtime (transaction SOAMANAGER) to expose
 * RFC-enabled function modules as web services.
 */

class SAPSoapClient {
  /**
   * @param {object} options
   * @param {string} options.host - SAP application server host
   * @param {string} options.port - HTTP port
   * @param {string} options.client - SAP client number
   * @param {string} options.user - SAP user
   * @param {string} options.password - SAP password
   * @param {number} [options.timeout=30000] - Request timeout in ms
   */
  constructor(options) {
    this.host = options.host;
    this.port = options.port;
    this.client = options.client;
    this.user = options.user;
    this.password = options.password;
    this.timeout = options.timeout || 30000;
    this._authHeader = 'Basic ' + Buffer.from(`${this.user}:${this.password}`).toString('base64');
  }

  /**
   * Call an RFC function module via SOAP
   *
   * @param {string} functionModule - e.g. 'RFC_READ_TABLE'
   * @param {object} params - Import/table parameters
   * @returns {object} Parsed RFC response
   */
  async callFunction(functionModule, params) {
    const envelope = this._buildEnvelope(functionModule, params);
    const url = this._getEndpointUrl(functionModule);

    const axios = require('axios');
    const response = await axios.post(url, envelope, {
      headers: {
        'Content-Type': 'text/xml; charset=utf-8',
        'Authorization': this._authHeader,
        'SOAPAction': 'urn:sap-com:document:sap:rfc:functions',
        'sap-client': this.client,
      },
      timeout: this.timeout,
      validateStatus: () => true,
      responseType: 'text',
    });

    if (response.status === 401) {
      throw new Error('SAP SOAP authentication failed');
    }
    if (response.status === 404) {
      // Try alternate endpoint
      return await this._tryAlternateEndpoint(functionModule, envelope);
    }
    if (response.status >= 400) {
      const faultMsg = this._extractSoapFault(response.data);
      throw new Error(`SAP SOAP error ${response.status}: ${faultMsg}`);
    }

    return this._parseResponse(functionModule, response.data);
  }

  /**
   * Try alternate SOAP endpoint if primary fails
   */
  async _tryAlternateEndpoint(functionModule, envelope) {
    const altUrl = `http://${this.host}:${this.port}/sap/bc/soap/rfc`;

    const axios = require('axios');
    const response = await axios.post(altUrl, envelope, {
      headers: {
        'Content-Type': 'text/xml; charset=utf-8',
        'Authorization': this._authHeader,
        'SOAPAction': `urn:sap-com:document:sap:rfc:functions:${functionModule}`,
        'sap-client': this.client,
      },
      timeout: this.timeout,
      validateStatus: () => true,
      responseType: 'text',
    });

    if (response.status >= 400) {
      const faultMsg = this._extractSoapFault(response.data);
      throw new Error(`SAP SOAP error (alternate) ${response.status}: ${faultMsg}`);
    }

    return this._parseResponse(functionModule, response.data);
  }

  /**
   * Get the SOAP endpoint URL for a function module
   */
  _getEndpointUrl(functionModule) {
    const fmLower = functionModule.toLowerCase();
    return `http://${this.host}:${this.port}/sap/bc/srt/rfc/sap/${fmLower}`;
  }

  /**
   * Build SOAP envelope for an RFC function module call
   */
  _buildEnvelope(functionModule, params) {
    const bodyXml = this._paramsToXml(functionModule, params);
    return [
      '<?xml version="1.0" encoding="UTF-8"?>',
      '<soapenv:Envelope xmlns:soapenv="http://schemas.xmlsoap.org/soap/envelope/" xmlns:urn="urn:sap-com:document:sap:rfc:functions">',
      '  <soapenv:Header/>',
      '  <soapenv:Body>',
      `    <urn:${functionModule}>`,
      bodyXml,
      `    </urn:${functionModule}>`,
      '  </soapenv:Body>',
      '</soapenv:Envelope>',
    ].join('\n');
  }

  /**
   * Convert JS params to XML elements for the SOAP body.
   * Handles flat params, table params (arrays of objects), and structure params.
   */
  _paramsToXml(functionModule, params, indent = '      ') {
    if (!params || typeof params !== 'object') return '';

    const lines = [];
    for (const [key, value] of Object.entries(params)) {
      if (Array.isArray(value)) {
        // Table parameter — array of items
        lines.push(`${indent}<${key}>`);
        for (const item of value) {
          lines.push(`${indent}  <item>`);
          if (typeof item === 'object') {
            for (const [ik, iv] of Object.entries(item)) {
              lines.push(`${indent}    <${ik}>${this._escapeXml(String(iv))}</${ik}>`);
            }
          } else {
            lines.push(`${indent}    ${this._escapeXml(String(item))}`);
          }
          lines.push(`${indent}  </item>`);
        }
        lines.push(`${indent}</${key}>`);
      } else if (typeof value === 'object' && value !== null) {
        // Structure parameter
        lines.push(`${indent}<${key}>`);
        for (const [sk, sv] of Object.entries(value)) {
          lines.push(`${indent}  <${sk}>${this._escapeXml(String(sv))}</${sk}>`);
        }
        lines.push(`${indent}</${key}>`);
      } else {
        // Scalar parameter
        lines.push(`${indent}<${key}>${this._escapeXml(String(value ?? ''))}</${key}>`);
      }
    }
    return lines.join('\n');
  }

  /**
   * Build RFC_READ_TABLE specific SOAP envelope (convenience method)
   */
  buildRfcReadTableEnvelope(tableName, fields, options, rowCount, delimiter) {
    const params = {
      QUERY_TABLE: tableName,
      DELIMITER: delimiter || '|',
      ROWCOUNT: rowCount || 500,
    };

    if (options && options.length > 0) {
      params.OPTIONS = options.map(text => ({ TEXT: text }));
    }

    if (fields && fields.length > 0) {
      params.FIELDS = fields.map(f => ({ FIELDNAME: f }));
    }

    return this._buildEnvelope('RFC_READ_TABLE', params);
  }

  /**
   * Parse SOAP response XML into JS objects
   */
  _parseResponse(functionModule, xmlText) {
    const { XMLParser } = require('fast-xml-parser');
    const parser = new XMLParser({
      ignoreAttributes: false,
      removeNSPrefix: true,
      isArray: (name) => {
        // Force these to always be arrays
        const arrayTags = ['item', 'DATA', 'FIELDS', 'OPTIONS', 'WA'];
        return arrayTags.includes(name);
      },
    });

    const parsed = parser.parse(xmlText);

    // Navigate to the response body
    const envelope = parsed.Envelope || parsed['soapenv:Envelope'] || parsed;
    const body = envelope.Body || envelope['soapenv:Body'] || envelope;

    // Find the response element (e.g., RFC_READ_TABLE.Response or RFC_READ_TABLEResponse)
    const responseKey = Object.keys(body).find(k =>
      k.includes(functionModule) || k.includes('Response')
    );

    if (!responseKey) {
      // Return the body as-is if we can't find the response wrapper
      return body;
    }

    return body[responseKey];
  }

  /**
   * Parse RFC_READ_TABLE response into structured rows
   *
   * RFC_READ_TABLE returns DATA as array of { WA: 'field1|field2|...' }
   * and FIELDS as array of { FIELDNAME, OFFSET, LENGTH, TYPE, FIELDTEXT }
   */
  parseRfcReadTableResponse(response) {
    const fields = (response.FIELDS || []).map(f =>
      typeof f === 'object' ? (f.item || [f]) : [{ FIELDNAME: f }]
    ).flat();

    const fieldNames = fields.map(f => f.FIELDNAME || f).map(n =>
      typeof n === 'string' ? n.trim() : String(n)
    );

    const data = response.DATA || [];
    const rows = [];

    for (const dataItem of data) {
      const wa = typeof dataItem === 'object' ? (dataItem.WA || dataItem) : dataItem;
      const waStr = typeof wa === 'string' ? wa : String(wa);
      const values = waStr.split('|').map(v => v.trim());

      const row = {};
      for (let i = 0; i < fieldNames.length && i < values.length; i++) {
        row[fieldNames[i]] = values[i];
      }
      rows.push(row);
    }

    return rows;
  }

  /**
   * Extract fault message from SOAP fault response
   */
  _extractSoapFault(xmlText) {
    if (!xmlText) return 'Empty response';
    try {
      const { XMLParser } = require('fast-xml-parser');
      const parser = new XMLParser({ removeNSPrefix: true });
      const parsed = parser.parse(xmlText);
      const envelope = parsed.Envelope || parsed;
      const body = envelope.Body || envelope;
      const fault = body.Fault || {};
      return fault.faultstring || fault.detail || JSON.stringify(fault) || 'Unknown SOAP fault';
    } catch (_) {
      // Try regex as last resort
      const match = xmlText.match(/<faultstring>(.*?)<\/faultstring>/s);
      return match ? match[1] : `Unparseable response: ${xmlText.substring(0, 200)}`;
    }
  }

  /**
   * Escape special XML characters
   */
  _escapeXml(str) {
    return str
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&apos;');
  }
}

module.exports = SAPSoapClient;
