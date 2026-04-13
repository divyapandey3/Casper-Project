using casper from '../db/schema';

/**
 * Chat Service — Conversational AI between engineer and agent
 * Supports the inline chat panel in the drill-down screen
 */
service ChatService @(path: '/api/chat') {

  entity Messages as projection on casper.ChatMessages;

  /**
   * Send a message to the agent and get a response
   * Uses the domain agent that diagnosed the incident, with full context
   */
  action sendMessage(
    incidentId : String,
    message    : String
  ) returns {
    response   : String;
    agentId    : String;
    tokensUsed : Integer;
  };

  /**
   * Get suggested quick prompts for an incident
   * Returns context-aware suggestions based on incident type
   */
  function getSuggestedPrompts(
    incidentId : String
  ) returns array of {
    prompt     : String;
    category   : String;
  };

  /**
   * Get chat history for an incident
   */
  function getChatHistory(
    incidentId : String
  ) returns array of {
    role       : String;
    message    : String;
    agentId    : String;
    timestamp  : Timestamp;
  };
}
