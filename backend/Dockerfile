# @path backend/Dockerfile
# @owner backend
# @responsibility Multi-stage build — imagem mínima com usuário não-root
# @see docs/TECH_STACK.md#stack-completo (Java 21)

FROM maven:3.9-eclipse-temurin-21-alpine AS builder
WORKDIR /app
COPY pom.xml .
RUN mvn dependency:go-offline -B --no-transfer-progress -q
COPY src ./src
RUN mvn package -DskipTests -B --no-transfer-progress -q

FROM eclipse-temurin:21-jre-alpine
WORKDIR /app
RUN addgroup -S appgroup && adduser -S appuser -G appgroup
USER appuser
COPY --from=builder /app/target/*.jar app.jar
EXPOSE 8080
# Limites medidos em docs/ARCHITECTURE.md#adr-014; aumente JAVA_OPTS junto com mem_limit no compose
ENV JAVA_OPTS="-Xmx384m -XX:+UseSerialGC -Xss512k"
ENTRYPOINT ["sh", "-c", "exec java $JAVA_OPTS -jar app.jar"]
