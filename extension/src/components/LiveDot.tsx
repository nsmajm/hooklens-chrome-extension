interface Props {
  connected: boolean;
}

export function LiveDot({ connected }: Props) {
  return (
    <span className="relative flex h-2 w-2 items-center justify-center">
      {connected && (
        <span
          className="absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"
          style={{ animation: "ping-once 1.5s cubic-bezier(0,0,0.2,1) infinite" }}
        />
      )}
      <span
        className={`relative inline-flex h-1.5 w-1.5 rounded-full ${
          connected ? "bg-emerald-400" : "bg-tx-faint"
        }`}
      />
    </span>
  );
}
