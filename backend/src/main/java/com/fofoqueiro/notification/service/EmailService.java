package com.fofoqueiro.notification.service;

import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.mail.javamail.MimeMessageHelper;
import org.springframework.stereotype.Service;
import org.springframework.web.util.HtmlUtils;

import java.util.List;
import java.util.stream.Collectors;

@Slf4j
@Service
public class EmailService {

    private final JavaMailSender mailSender;
    private final String from;
    private final String fromName;

    public EmailService(JavaMailSender mailSender,
                        @Value("${email.from}") String from,
                        @Value("${email.from-name}") String fromName) {
        this.mailSender = mailSender;
        this.from = from;
        this.fromName = fromName;
    }

    public void sendCamerasOffline(String to, List<String> messages, String orgName) {
        String subject = "[" + orgName + "] " + (messages.size() == 1 ? messages.get(0) : messages.size() + " câmeras fora do ar");
        String items = messages.stream().map(m -> "<li>" + HtmlUtils.htmlEscape(m) + "</li>").collect(Collectors.joining());
        String body = "<h2>Câmeras fora do ar em " + HtmlUtils.htmlEscape(orgName) + "</h2>" +
                "<ul>" + items + "</ul>" +
                "<p>Confira se elas estão ligadas e na rede. Enquanto estiverem fora do ar, não há gravação.</p>";
        sendHtml(to, subject, body);
    }

    public void sendWelcome(String to, String name) {
        String body = "<h2>Boas-vindas ao Fofoqueiro</h2>" +
                "<p>Sua conta " + HtmlUtils.htmlEscape(name) + " foi criada. Entre com a senha que o administrador passou " +
                "e troque-a em Configurações, na aba Minha conta.</p>";
        sendHtml(to, "Sua conta no Fofoqueiro", body);
    }

    private void sendHtml(String to, String subject, String htmlBody) {
        try {
            var message = mailSender.createMimeMessage();
            var helper = new MimeMessageHelper(message, true, "UTF-8");
            helper.setFrom(from, fromName);
            helper.setTo(to);
            helper.setSubject(subject);
            helper.setText(htmlBody, true);
            mailSender.send(message);
            log.info("Email sent to {}: {}", to, subject);
        } catch (Exception e) {
            log.error("Failed to send email to {}: {}", to, e.getMessage());
        }
    }
}
