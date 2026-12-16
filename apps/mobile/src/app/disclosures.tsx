import { Linking, ScrollView, Text } from "react-native";
import { Card, H2, Meta } from "../components/ui";
import { c } from "../theme";

// Draft copy. Final text must be approved by counsel and the CCO before beta.
export default function Disclosures() {
  const p = { color: c.ink, fontSize: 14, lineHeight: 21, marginBottom: 8 } as const;
  return (
    <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 40 }}>
      <Card>
        <H2>Risk</H2>
        <Text style={p}>Event contracts pay $1 if the event happens and $0 if it does not. You can lose the full amount you pay for a contract.</Text>
        <Text style={p}>Prices can move fast and liquidity can be thin. A limit order may not fill. A market order may fill at a worse price, up to the worst price shown on your ticket.</Text>
      </Card>
      <Card>
        <H2>What Emporion is</H2>
        <Text style={p}>Emporion is software that sends your orders to Kalshi, a CFTC-designated contract market. Your account, funds and positions are held by Kalshi, not by Emporion.</Text>
        <Text style={p}>Emporion does not recommend trades or tell you what to buy or sell. Charts and data are for information only.</Text>
        <Text style={p}>Trading is not available in every state. Utah is not available at this time.</Text>
      </Card>
      <Card>
        <H2>Need help?</H2>
        <Text style={p}>If trading stops being fun, use the kill switch, a cool-off or self-exclusion in Safeguards.</Text>
        <Text style={[p, { color: c.goldDark, fontWeight: "700" }]} onPress={() => Linking.openURL("tel:18005224700")}>National Problem Gambling Helpline: 1-800-522-4700</Text>
        <Meta>Draft disclosures. Final wording pending counsel review.</Meta>
      </Card>
    </ScrollView>
  );
}
