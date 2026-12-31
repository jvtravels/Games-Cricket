import { Phone } from "../../../ui/kit";
import { Crest } from "../../../ui/GroupSquad";
import { navigate } from "../../../nav";
import { api } from "../../../api/client";
import { BackBtn, KV, State, useFetched } from "../market/shared";

export function ServerColours() {
  const { data: me, error, loading, reload } = useFetched(api.me, []);
  return (
    <Phone active="Club" title="Club colours" sub="Your crest">
      <BackBtn label="club" onClick={() => navigate("club")} />
      {loading && !me && <State icon="clock" label="Loading" title="Loading your club" />}
      {error && <State tone="err" icon="lock" label="Not loaded" title={error}><button type="button" className="btn s" onClick={() => void reload()} style={{ minHeight: 48 }}>Try again</button></State>}
      {me && !me.club && <State icon="user" label="No club" title="You have no club yet">Create a club to get a crest.</State>}
      {me?.club && (
        <>
          <div className="raise" style={{ padding: 14, display: "grid", justifyItems: "center", gap: 8 }}>
            <Crest n={me.club.name} size={96} />
            <div className="serif" style={{ fontSize: 22, fontWeight: 800 }}>{me.club.name}</div>
          </div>
          <div className="card" style={{ padding: "6px 14px" }}><KV k="Club" v={me.club.name} /><KV k="City" v={me.club.city} /></div>
          <State icon="lock" label="Not available yet" title="Colour choices are not available yet">
            The crest is drawn from your club name. Choosing a colour is not supported by the service yet, so nothing here can be changed or saved.
          </State>
        </>
      )}
    </Phone>
  );
}
