# syntax=docker/dockerfile:1

# ---- Stage 1: build the Angular SPA ----
FROM node:24 AS web
WORKDIR /web
COPY web/package.json web/package-lock.json ./
RUN npm ci
COPY web/ ./
RUN npx ng build

# ---- Stage 2: publish the API (+ Runner) with the SPA as wwwroot ----
FROM mcr.microsoft.com/dotnet/sdk:10.0 AS build
WORKDIR /src
COPY global.json Directory.Build.props InterviewPrep.slnx ./
COPY src/ src/
# The SPA is built in the node stage, so skip the MSBuild BuildWeb target here.
RUN dotnet publish src/InterviewPrep.Api -c Release -o /app/publish -p:SkipWebBuild=true
COPY --from=web /web/dist/web/browser/ /app/publish/wwwroot/

# ---- Stage 3: runtime (aspnet image includes the dotnet host used to spawn the Runner) ----
FROM mcr.microsoft.com/dotnet/aspnet:10.0 AS final
WORKDIR /app
COPY --from=build /app/publish ./
COPY content/ /app/content/
RUN mkdir -p /app/data && chown -R $APP_UID:$APP_UID /app/data
ENV ASPNETCORE_URLS=http://+:5080 \
    Content__Root=/app/content \
    ConnectionStrings__Default="Data Source=/app/data/interviewprep.db"
USER $APP_UID
EXPOSE 5080
VOLUME /app/data
ENTRYPOINT ["dotnet", "InterviewPrep.Api.dll"]
