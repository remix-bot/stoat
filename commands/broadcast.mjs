import { CommandBuilder } from "../src/CommandHandler.mjs";
import { Message } from "../src/MessageHandler.mjs";
import { PlayerManager } from "../src/PlayerManager.mjs";

export const command = new CommandBuilder()
  .setName("broadcast")
  .setDescription("Send a text message to a select group of channels.", "commands.broadcast")
  .addRequirement(r =>
    r.setOwnerOnly(true)
  ).addChoiceOption(c =>
    c.setName("group")
      .setDescription("What group of channels to send the message to. `player-channel` broadcasts to currently active player text channels, nothing else is implemented yet")
      .addChoices("player-channel", "server")
      .setRequired(true)
  ).addTextOption(c =>
    c.setName("message")
      .setDescription("The message to broadcast")
      .setRequired(true)
  );

/**
 * @param {Message} msg
 * @param {Object} data
 */
export const run = async function(msg, data) {
  const group = data.get("group").value;
  const txt = data.get("message").value;
  if (txt === "") return msg.replyEmbed("message cannot be empty");
  if (group === "player-channel") {
    /** @type {PlayerManager} */
    const players = this.players;
    const active = players.playerList().filter(p => p.state != "off");
    active.forEach(p => p.messageChannel.sendEmbed(txt));
    msg.replyEmbed("Sending to " + active.length + " channel(s).");
  } else {
    msg.replyEmbed("Not implemented.");
  }
}
