FROM scratch
COPY --chmod=0555 caddy /caddy
COPY Caddyfile /etc/caddy/Caddyfile
COPY site/ /site/
USER 54318:54318
ENTRYPOINT ["/caddy","run","--config","/etc/caddy/Caddyfile","--adapter","caddyfile"]
