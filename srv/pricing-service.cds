/**
 * Pricing Agent Service — MCP-powered pricing analysis
 *
 * Exposes the Pricing Agent capabilities via CAP service endpoints.
 * The agent uses MCP (Model Context Protocol) to access SAP data
 * through the custom SAP MCP Server wrapping ADT Data Preview.
 */
service PricingAgentService @(path: '/api/pricing') {

  /**
   * Run full pricing analysis — identifies expired conditions,
   * stuck orders, revenue impact, and generates recommendations.
   * This is the primary drill-down endpoint for Pricing KPIs.
   */
  function analyzePricing() returns String;

  /**
   * List all available MCP tools from the SAP MCP Server.
   * Demonstrates dynamic tool discovery — a key MCP capability.
   */
  function listMCPTools() returns String;

  /**
   * Call any MCP tool by name with arguments.
   * Enables ad-hoc SAP data queries from the UI or chat panel.
   */
  function callMCPTool(toolName: String, args: String) returns String;

  /**
   * Get pricing conditions summary (quick view for KPI tooltip)
   */
  function getPricingConditionsSummary() returns String;

  /**
   * Get stuck orders summary (quick view for KPI tooltip)
   */
  function getStuckOrdersSummary() returns String;
}
